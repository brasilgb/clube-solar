package br.com.lojasolar.serasaidf

import android.app.Activity
import android.content.Context
import android.os.Bundle
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener

/** Os launchers da Serasa só podem ser registrados no onCreate da Activity. */
class SerasaIdfPackage : Package {
  override fun createReactActivityLifecycleListeners(activityContext: Context): List<ReactActivityLifecycleListener> =
    listOf(object : ReactActivityLifecycleListener {
      override fun onCreate(activity: Activity, savedInstanceState: Bundle?) {
        SerasaIdfBridge.register(activity)
      }
    })
}
