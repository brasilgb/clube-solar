package br.com.lojasolar.serasaidf

import android.app.Activity
import android.content.Context
import expo.modules.kotlin.Promise

/** Build sem as credenciais da Serasa: tudo responde "não configurado". */
object SerasaIdfBridge {
  const val enabled = false

  private fun notConfigured(promise: Promise) =
    promise.reject("NOT_CONFIGURED", "SDK da Serasa não incluído neste build (faltam as credenciais no .env).", null)

  fun register(activity: Activity) = Unit

  fun setup(context: Context, promise: Promise) = notConfigured(promise)

  fun startLiveness(context: Context, promise: Promise) = notConfigured(promise)

  fun startDocumentScan(context: Context, documents: List<String>, promise: Promise) = notConfigured(promise)
}
