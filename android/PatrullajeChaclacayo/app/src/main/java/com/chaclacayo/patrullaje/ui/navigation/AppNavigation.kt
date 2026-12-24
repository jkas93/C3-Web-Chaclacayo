package com.chaclacayo.patrullaje.ui.navigation

import androidx.compose.runtime.Composable
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.chaclacayo.patrullaje.data.remote.AuthService
import com.chaclacayo.patrullaje.ui.auth.LoginScreen
import com.chaclacayo.patrullaje.ui.detalle.DetalleEmergenciaScreen
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.ui.unit.dp
import com.chaclacayo.patrullaje.ui.home.HomeScreen
import com.chaclacayo.patrullaje.ui.perfil.PerfilScreen

import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.LaunchedEffect
import androidx.navigation.compose.currentBackStackEntryAsState

@Composable
fun AppNavigation(
    authService: AuthService,
    pendingEmergenciaId: String? = null,
    onEmergencyConsumed: () -> Unit = {}
) {
    val navController = rememberNavController()
    val startDestination = if (authService.getLoggedUid() != null) "home" else "login"

    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry?.destination?.route

    val bottomBarRoutes = listOf("home", "perfil")

    LaunchedEffect(pendingEmergenciaId, currentRoute) {
        val emergenciaId = pendingEmergenciaId?.trim().orEmpty()
        if (emergenciaId.isNotEmpty()
            && authService.getLoggedUid() != null
            && currentRoute != null
            && currentRoute != "login"
            && currentRoute != "detalle/{emergenciaId}") {
            navController.navigate("detalle/$emergenciaId") {
                launchSingleTop = true
            }
            onEmergencyConsumed()
        }
    }

    Scaffold(
        bottomBar = {
            if (currentRoute in bottomBarRoutes) {
                NavigationBar(
                    containerColor = androidx.compose.material3.MaterialTheme.colorScheme.surface
                ) {
                    NavigationBarItem(
                        selected = currentRoute == "home",
                        onClick = {
                            if (currentRoute != "home") {
                                navController.navigate("home") {
                                    popUpTo(navController.graph.startDestinationId) { saveState = true }
                                    launchSingleTop = true
                                    restoreState = true
                                }
                            }
                        },
                        icon = { Icon(Icons.Default.Home, contentDescription = "Inicio") },
                        label = { Text("Inicio") }
                    )
                    NavigationBarItem(
                        selected = currentRoute == "perfil",
                        onClick = {
                            if (currentRoute != "perfil") {
                                navController.navigate("perfil") {
                                    popUpTo(navController.graph.startDestinationId) { saveState = true }
                                    launchSingleTop = true
                                    restoreState = true
                                }
                            }
                        },
                        icon = { Icon(Icons.Default.Person, contentDescription = "Perfil") },
                        label = { Text("Perfil") }
                    )
                }
            }
        }
    ) { innerPadding ->
        NavHost(
            navController = navController, 
            startDestination = startDestination,
            modifier = androidx.compose.ui.Modifier.padding(innerPadding)
        ) {
            composable("login") {
                LoginScreen(
                    onNavigateToHome = {
                        navController.navigate("home") {
                            popUpTo("login") { inclusive = true }
                        }
                    }
                )
            }
            composable("home") {
                HomeScreen(
                    onLogout = {
                        navController.navigate("login") {
                            popUpTo("home") { inclusive = true }
                        }
                    },
                    onNavigateToDetalle = { emergenciaId ->
                        navController.navigate("detalle/$emergenciaId") {
                            launchSingleTop = true
                        }
                    }
                )
            }
            // Pantalla Perfil Placeholder
            composable("perfil") {
                PerfilScreen(
                    onNavigateOut = {
                        navController.navigate("login") {
                            popUpTo("home") { inclusive = true }
                        }
                    }
                )
            }
            // #9 FIX: New route for emergency detail screen
            composable(
                route = "detalle/{emergenciaId}",
                arguments = listOf(navArgument("emergenciaId") { type = NavType.StringType })
            ) { backStackEntry ->
                val emergenciaId = backStackEntry.arguments?.getString("emergenciaId") ?: ""
                DetalleEmergenciaScreen(
                    emergenciaId = emergenciaId,
                    onBack = { navController.popBackStack() }
                )
            }
        }
    }
}
