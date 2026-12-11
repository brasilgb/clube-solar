package br.com.lojasolar.serasaidf

import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SerasaIdfModule : Module() {
  private val context
    get() = requireNotNull(appContext.reactContext) { "React context indisponível" }.applicationContext

  override fun definition() = ModuleDefinition {
    Name("SerasaIdf")

    Constant("enabled") { SerasaIdfBridge.enabled }

    // Troca de chaves com a Serasa: uma vez só, antes de qualquer captura.
    AsyncFunction("setup") { promise: Promise ->
      SerasaIdfBridge.setup(context, promise)
    }

    AsyncFunction("startLiveness") { promise: Promise ->
      SerasaIdfBridge.startLiveness(context, promise)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("startDocumentScan") { documents: List<String>, promise: Promise ->
      SerasaIdfBridge.startDocumentScan(context, documents, promise)
    }.runOnQueue(Queues.MAIN)
  }
}
