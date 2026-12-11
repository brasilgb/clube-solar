package br.com.lojasolar.serasaidf

import android.app.Activity
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import androidx.activity.ComponentActivity
import br.com.serasaexperian.android.sdk.SerasaExperianIDF
import br.com.serasaexperian.android.sdk.SerasaExperianIDFRegisterDocument
import br.com.serasaexperian.android.sdk.SerasaExperianIDFRegisterLiveness
import br.com.serasaexperian.android.sdk.document.model.DocumentCaptureResult
import br.com.serasaexperian.android.sdk.document.environment.creator.DocumentConfigBuilder
import br.com.serasaexperian.android.sdk.document.exceptions.DocumentErrors
import br.com.serasaexperian.android.sdk.document.model.DocumentType
import com.facetec.sdk.FaceTecCustomization
import br.com.serasaexperian.android.sdk.biometrics.exception.LivenessErrors
import br.com.serasaexperian.android.sdk.biometrics.model.LivenessProvider
import br.com.serasaexperian.android.sdk.biometrics.model.LivenessSuccess
import expo.modules.kotlin.Promise
import java.io.File

/**
 * Liga o SerasaExperianIDFSDK ao JS: uma instância por app, setup uma vez só e os launchers
 * registrados no onCreate da Activity (exigência do SDK). Cada captura guarda a promise até o
 * callback do SDK responder.
 */
object SerasaIdfBridge {
  const val enabled = true
  private const val TAG = "SerasaIdf"

  private var sdk: SerasaExperianIDF? = null
  private var livenessLauncher: SerasaExperianIDFRegisterLiveness? = null
  private var documentLauncher: SerasaExperianIDFRegisterDocument? = null

  private enum class SetupState { IDLE, RUNNING, READY }
  private var setupState = SetupState.IDLE
  private val setupWaiters = mutableListOf<Promise>()
  private var setupAttempt = 0
  private const val SETUP_TIMEOUT_MS = 30_000L
  private val main = Handler(Looper.getMainLooper())

  private var pendingLiveness: Promise? = null
  private var pendingDocument: Promise? = null

  private fun instance(context: Context): SerasaExperianIDF =
    sdk ?: SerasaExperianIDF.getInstance(context.applicationContext, BuildConfig.SDK_KEY).also { sdk = it }

  fun register(activity: Activity) {
    val host = activity as? ComponentActivity ?: return
    val serasa = instance(host)
    livenessLauncher = serasa.registerLivenessLauncher(
      host,
      onSuccess = { result -> onLivenessSuccess(result) },
      onError = { error -> onLivenessError(error) },
    )
    documentLauncher = serasa.registerDocumentScanLauncher(
      host,
      onResult = { result -> onDocumentResult(result) },
      onError = { error -> onDocumentError(error) },
    )
  }

  /**
   * O setup do SDK não tem prazo: sem rede ele nunca responde e todas as capturas ficariam
   * esperando. Depois de [SETUP_TIMEOUT_MS] as promises são rejeitadas e o próximo pedido tenta
   * de novo. Callbacks de uma tentativa antiga (que chegarem depois do timeout) são ignorados.
   */
  fun setup(context: Context, promise: Promise) {
    main.post {
      when (setupState) {
        SetupState.READY -> promise.resolve(null)
        SetupState.RUNNING -> setupWaiters.add(promise)
        SetupState.IDLE -> startSetup(context, promise)
      }
    }
  }

  private fun startSetup(context: Context, promise: Promise) {
    val attempt = ++setupAttempt
    setupState = SetupState.RUNNING
    setupWaiters.add(promise)
    main.postDelayed({
      if (attempt != setupAttempt || setupState != SetupState.RUNNING) return@postDelayed
      Log.w(TAG, "setup sem resposta em ${SETUP_TIMEOUT_MS / 1000}s")
      setupState = SetupState.IDLE
      setupAttempt++
      finishSetup { it.reject("SETUP_TIMEOUT", "A Serasa não respondeu. Verifique a conexão.", null) }
    }, SETUP_TIMEOUT_MS)
    try {
      instance(context).setup(
        onSuccess = {
          main.post {
            if (attempt != setupAttempt) return@post
            setupState = SetupState.READY
            finishSetup { it.resolve(null) }
          }
        },
        onError = { error ->
          main.post {
            if (attempt != setupAttempt) return@post
            Log.w(TAG, "setup falhou", error)
            setupState = SetupState.IDLE
            setupAttempt++
            finishSetup { it.reject("SETUP_ERROR", error.localizedMessage ?: "Falha no setup da Serasa", error) }
          }
        },
      )
    } catch (error: Exception) {
      Log.w(TAG, "setup lançou exceção", error)
      setupState = SetupState.IDLE
      setupAttempt++
      finishSetup { it.reject("SETUP_ERROR", error.localizedMessage ?: "Falha no setup da Serasa", error) }
    }
  }

  private fun finishSetup(action: (Promise) -> Unit) {
    val waiters = setupWaiters.toList()
    setupWaiters.clear()
    // Se o JS recarregou durante o setup, a promise antiga já não existe: ignora e segue.
    waiters.forEach { promise -> runCatching { action(promise) } }
  }

  fun startLiveness(context: Context, promise: Promise) {
    val launcher = livenessLauncher
      ?: return promise.reject("NOT_REGISTERED", "Liveness não registrado no onCreate da Activity.", null)
    if (pendingLiveness != null) return promise.reject("BUSY", "Já há uma captura de rosto em andamento.", null)
    pendingLiveness = promise
    launcher.startLiveness(LivenessProvider.Facetec(FaceTecCustomization()))
  }

  fun startDocumentScan(context: Context, documents: List<String>, promise: Promise) {
    val launcher = documentLauncher
      ?: return promise.reject("NOT_REGISTERED", "Captura de documento não registrada no onCreate da Activity.", null)
    if (pendingDocument != null) return promise.reject("BUSY", "Já há uma captura de documento em andamento.", null)
    val accepted = documents.mapNotNull { name -> DocumentType.values().find { it.strValue == name } }
    val config = DocumentConfigBuilder(context)
      .setWizard(true)
      .setCropEnable(true)
      .setShowThumbnail(true)
      .setShowPhotoLibraryButton(true)
      .setShowTooltip(true)
      .setAttempts(1)
      .setCloseButtonEnable(true)
      .build()
    pendingDocument = promise
    launcher.startDocumentScan(accepted, config)
  }

  private fun onLivenessSuccess(result: LivenessSuccess) {
    // FaceTec v10 (SDK 3.x) devolve só o payload; as imagens ficam com a Serasa.
    pendingLiveness?.resolve(captureResult(result.payload, result.paths))
    pendingLiveness = null
  }

  private fun onLivenessError(error: LivenessErrors) {
    // PROVIDER_ERROR traz o motivo real em detailedError (FaceTecSessionStatus). No
    // INTERNAL_RESULT_ERROR o SDK põe o próprio enum ali: é o FaceTecSessionActivity que fechou
    // sem resultado (resultCode != RESULT_OK ou Intent nulo) — ver logcat do FaceTec.
    val detail = when (val d = error.detailedError) {
      null -> "sem detalhe"
      error -> "FaceTec fechou sem resultado"
      else -> "${d.javaClass.simpleName}.$d"
    }
    Log.w(TAG, "Liveness falhou: ${error.name} | ${error.message} | $detail")
    pendingLiveness?.reject(error.name, "Falha na captura do rosto: ${error.name} ($detail)", null)
    pendingLiveness = null
  }

  private fun onDocumentResult(result: DocumentCaptureResult) {
    pendingDocument?.resolve(captureResult(result.payload, result.captures))
    pendingDocument = null
  }

  private fun onDocumentError(error: DocumentErrors) {
    pendingDocument?.reject(error.name, "Falha na captura do documento: ${error.name}", null)
    pendingDocument = null
  }

  /** Payload + arquivos em base64, sem alterar as imagens (a Serasa recusa imagem recomprimida). */
  private fun captureResult(payload: String, paths: List<String>): Map<String, Any> {
    val files = paths.mapNotNull { path ->
      val file = File(path)
      if (!file.exists()) return@mapNotNull null
      val bytes = file.readBytes()
      val isPdf = bytes.size >= 4 && String(bytes, 0, 4, Charsets.US_ASCII) == "%PDF"
      mapOf("type" to if (isPdf) "pdf" else "image", "data" to Base64.encodeToString(bytes, Base64.NO_WRAP))
    }
    return mapOf("payload" to payload, "files" to files)
  }
}
