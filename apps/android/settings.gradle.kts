pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\.android.*")
                includeGroupByRegex("com\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}
plugins {
    id("org.gradle.toolchains.foojay-resolver-convention") version "1.0.0"
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "C3-Chaclacayo-Android"

include(":core-c3")
include(":patrullaje-app")
project(":patrullaje-app").projectDir = file("PatrullajeChaclacayo/app")
include(":vecino-app")
project(":vecino-app").projectDir = file("VecinoChaclacayoSeguro/app")
