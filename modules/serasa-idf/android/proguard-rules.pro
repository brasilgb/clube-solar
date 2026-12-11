# Regras do R8 que o módulo leva para o app (consumerProguardFiles).

# O serasa-sdk traz o firebase-installations-ktx 18, que usa as classes "fachada" do Kotlin
# (ex.: kotlin.collections.CollectionsKt__*). Elas herdam umas das outras com visibilidade de pacote;
# se o R8 mover só uma delas para outro pacote, o app fecha na abertura com IllegalAccessError.
-keepnames class kotlin.**Kt__**

# SDKs da Serasa e FaceTec usam reflexão e código nativo.
-keep class br.com.serasaexperian.** { *; }
-keep class com.facetec.sdk.** { *; }
-dontwarn com.facetec.sdk.**
