import ExpoModulesCore

/// Build sem as credenciais da Serasa: tudo responde "não configurado".
public class SerasaIdfModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SerasaIdf")

    Constant("enabled") { false }

    AsyncFunction("setup") { () throws in throw NotConfigured() }
    AsyncFunction("startLiveness") { () throws in throw NotConfigured() }
    AsyncFunction("startDocumentScan") { (_: [String]) throws in throw NotConfigured() }
  }
}

final class NotConfigured: Exception, @unchecked Sendable {
  override var code: String { "NOT_CONFIGURED" }
  override var reason: String { "SDK da Serasa não incluído neste build (faltam as credenciais no .env)." }
}
