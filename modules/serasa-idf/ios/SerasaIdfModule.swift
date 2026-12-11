import ExpoModulesCore
import FaceTecSDK
#if canImport(SerasaExperianIDFSDKHomolog)
import SerasaExperianIDFSDKHomolog
private let apiKeyName = "SerasaIdfApiKeyHomolog"
#else
import SerasaExperianIDFSDK
private let apiKeyName = "SerasaIdfApiKeyProducao"
#endif

/// Liga o SerasaExperianIDFSDK ao JS: setup uma vez só; cada captura guarda a promise até o delegate responder.
public class SerasaIdfModule: Module {
  private var sdk: SerasaExperianIDF?
  private var setupDone = false
  private var setupRunning = false
  private var setupWaiters: [Promise] = []
  private let delegate = SerasaIdfDelegate()

  public func definition() -> ModuleDefinition {
    Name("SerasaIdf")

    Constant("enabled") { true }

    AsyncFunction("setup") { (promise: Promise) in
      self.setup(promise)
    }.runOnQueue(.main)

    AsyncFunction("startLiveness") { (promise: Promise) in
      guard let (serasa, viewController) = self.prepare(promise) else { return }
      guard self.delegate.begin(promise) else { return }
      let config = SerasaExperianIDFLivenessConfig(customLivenessConfig: FaceTecCustomization(), livenessProvider: .facetec)
      config.generalConfig.showWizardScreens = true
      do {
        try serasa.startLiveness(viewController: viewController, delegate: self.delegate, config: config)
      } catch {
        self.delegate.fail(code: "LIVENESS_ERROR", error: error)
      }
    }.runOnQueue(.main)

    AsyncFunction("startDocumentScan") { (_: [String], promise: Promise) in
      guard let (serasa, viewController) = self.prepare(promise) else { return }
      guard self.delegate.begin(promise) else { return }
      let config = SerasaExperianIDFDocumentConfig()
      config.generalConfig.showWizardScreens = true
      serasa.startDocumentScan(viewController: viewController, delegate: self.delegate, config: config)
    }.runOnQueue(.main)
  }

  private func instance() throws -> SerasaExperianIDF {
    if let sdk { return sdk }
    let key = Bundle.main.object(forInfoDictionaryKey: apiKeyName) as? String ?? ""
    let created = try SerasaExperianIDF.getInstance(withApiKey: key)
    sdk = created
    return created
  }

  private func setup(_ promise: Promise) {
    if setupDone { return promise.resolve(nil) }
    setupWaiters.append(promise)
    if setupRunning { return }
    setupRunning = true
    do {
      try instance().setup { error in
        DispatchQueue.main.async {
          self.setupRunning = false
          self.setupDone = error == nil
          let waiters = self.setupWaiters
          self.setupWaiters = []
          for waiter in waiters {
            if let error {
              waiter.reject("SETUP_ERROR", error.localizedDescription)
            } else {
              waiter.resolve(nil)
            }
          }
        }
      }
    } catch {
      setupRunning = false
      let waiters = setupWaiters
      setupWaiters = []
      waiters.forEach { $0.reject("INIT_ERROR", error.localizedDescription) }
    }
  }

  private func prepare(_ promise: Promise) -> (SerasaExperianIDF, UIViewController)? {
    guard let viewController = appContext?.utilities?.currentViewController() else {
      promise.reject("NO_VIEW", "Tela atual indisponível para abrir a captura.")
      return nil
    }
    do {
      return (try instance(), viewController)
    } catch {
      promise.reject("INIT_ERROR", error.localizedDescription)
      return nil
    }
  }
}

/// Recebe o fim das capturas (liveness e documento) e devolve payload + arquivos em base64.
final class SerasaIdfDelegate: NSObject, SerasaExperianIDFLivenessDelegate, SerasaExperianIDFDocumentScanDelegate {
  private var pending: Promise?

  func begin(_ promise: Promise) -> Bool {
    if pending != nil {
      promise.reject("BUSY", "Já há uma captura em andamento.")
      return false
    }
    pending = promise
    return true
  }

  func fail(code: String, error: Error?) {
    // O SDK não separa o cancelamento num código próprio: o JS precisa dele para não mostrar erro.
    let canceled = error.map { String(describing: $0).lowercased().contains("cancel") } ?? false
    pending?.reject(canceled ? "CANCELED_BY_USER" : code, error?.localizedDescription ?? "Captura não concluída.")
    pending = nil
  }

  func livenessDidFinish(livenessObject: SerasaExperianIDFCaptureResult?, error: Error?) {
    finish(livenessObject, error: error, code: "LIVENESS_ERROR")
  }

  func documentScanDidFinish(documentObject: SerasaExperianIDFCaptureResult?, error: Error?) {
    finish(documentObject, error: error, code: "DOCUMENT_ERROR")
  }

  private func finish(_ result: SerasaExperianIDFCaptureResult?, error: Error?, code: String) {
    guard let result else { return fail(code: code, error: error) }
    let files: [[String: String]] = result.images.map { data in
      let isPdf = data.count >= 4 && data.prefix(4) == Data("%PDF".utf8)
      return ["type": isPdf ? "pdf" : "image", "data": data.base64EncodedString()]
    }
    pending?.resolve(["payload": result.payload, "files": files])
    pending = nil
  }
}
