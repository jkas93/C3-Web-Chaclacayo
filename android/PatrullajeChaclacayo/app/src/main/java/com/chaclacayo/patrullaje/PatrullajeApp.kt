package com.chaclacayo.patrullaje

import android.app.Application
import dagger.hilt.android.HiltAndroidApp

@HiltAndroidApp
class PatrullajeApp : Application() {

    override fun onCreate() {
        super.onCreate()
        instalarProveedorAppCheck()
    }
}
