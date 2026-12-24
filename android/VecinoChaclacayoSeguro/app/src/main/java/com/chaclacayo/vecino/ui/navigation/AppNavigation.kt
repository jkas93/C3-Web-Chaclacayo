package com.chaclacayo.vecino.ui.navigation

import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.chaclacayo.vecino.data.remote.AuthService
import com.chaclacayo.vecino.ui.auth.LoginScreen
import com.chaclacayo.vecino.ui.auth.InitialAccessKeyScreen
import com.chaclacayo.vecino.ui.auth.PinVerificationScreen
import com.chaclacayo.vecino.ui.estado.EstadoEmergenciaScreen
import com.chaclacayo.vecino.ui.home.HomeScreen
import com.chaclacayo.vecino.ui.historial.HistorialScreen
import com.chaclacayo.vecino.ui.perfil.PerfilScreen
import com.chaclacayo.vecino.ui.perfil.options.CambiarContrasenaScreen
import com.chaclacayo.vecino.ui.perfil.options.NotificacionesScreen
import com.chaclacayo.vecino.ui.perfil.options.PrivacidadScreen
import com.chaclacayo.vecino.ui.perfil.options.SoporteScreen
import com.chaclacayo.vecino.ui.sigilo.FakeShutdownScreen
import com.chaclacayo.vecino.ui.theme.C3Cyan
import com.chaclacayo.vecino.ui.theme.Navy900
import com.chaclacayo.vecino.ui.theme.TextSecondary
import com.chaclacayo.vecino.ui.theme.White

@Composable
fun AppNavigation(authService: AuthService) {
    val navController = rememberNavController()
    
    val hasValidSession = authService.getCurrentUserUid() != null && authService.getLoggedDni() != null
    val startDest = when {
        !hasValidSession -> "login"
        authService.requiresAccessKeyChange() -> "initial_access_key"
        else -> "pin"
    }

    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = navBackStackEntry?.destination

    val bottomNavItems = listOf(
        Triple("home", "Inicio", Icons.Default.Home),
        Triple("historial", "Historial", Icons.AutoMirrored.Filled.List),
        Triple("perfil", "Perfil", Icons.Default.Person)
    )

    val showBottomNav = currentDestination?.route in listOf("home", "historial", "perfil")

    Scaffold(
        bottomBar = {
            if (showBottomNav) {
                NavigationBar(
                    containerColor = Navy900,
                    tonalElevation = 8.dp
                ) {
                    bottomNavItems.forEach { item ->
                        val selected = currentDestination?.hierarchy?.any { it.route == item.first } == true
                        NavigationBarItem(
                            icon = {
                                Column(
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    if (selected) {
                                        Box(
                                            modifier = Modifier
                                                .width(32.dp)
                                                .height(3.dp)
                                                .background(
                                                    C3Cyan,
                                                    RoundedCornerShape(percent = 50)
                                                )
                                        )
                                        Spacer(modifier = Modifier.height(4.dp))
                                    } else {
                                        Spacer(modifier = Modifier.height(7.dp))
                                    }
                                    Icon(item.third, contentDescription = item.second)
                                }
                            },
                            label = {
                                Text(
                                    text = item.second,
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
                                    color = if (selected) White else TextSecondary
                                )
                            },
                            selected = selected,
                            onClick = {
                                navController.navigate(item.first) {
                                    popUpTo(navController.graph.findStartDestination().id) {
                                        saveState = true
                                    }
                                    launchSingleTop = true
                                    restoreState = true
                                }
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = C3Cyan,
                                unselectedIconColor = TextSecondary,
                                indicatorColor = Color.Transparent
                            )
                        )
                    }
                }
            }
        }
    ) { paddingValues ->
        NavHost(
            navController = navController, 
            startDestination = startDest,
            modifier = Modifier.padding(paddingValues)
        ) {
            composable("login") {
                LoginScreen(
                    onLoginSuccess = {
                        val destination = if (authService.requiresAccessKeyChange()) "initial_access_key" else "pin"
                        navController.navigate(destination) {
                            popUpTo("login") { inclusive = true }
                        }
                    }
                )
            }
            composable("initial_access_key") {
                InitialAccessKeyScreen(
                    authService = authService,
                    onSuccess = {
                        navController.navigate("pin") {
                            popUpTo("initial_access_key") { inclusive = true }
                        }
                    }
                )
            }
            composable("pin") {
                PinVerificationScreen(
                    onSuccess = {
                        navController.navigate("home") {
                            popUpTo("pin") { inclusive = true }
                        }
                    },
                    onCoaccion = {
                        navController.navigate("sigilo") {
                            popUpTo("pin") { inclusive = true }
                        }
                    }
                )
            }
            composable("home") {
                HomeScreen(navController = navController)
            }
            composable("historial") {
                HistorialScreen()
            }
            composable("perfil") {
                PerfilScreen(
                    onLogout = {
                        authService.logout()
                        navController.navigate("login") {
                            popUpTo(0) { inclusive = true }
                        }
                    },
                    onNavigateToPassword = { navController.navigate("password") },
                    onNavigateToNotifications = { navController.navigate("notifications") },
                    onNavigateToPrivacy = { navController.navigate("privacy") },
                    onNavigateToSupport = { navController.navigate("support") }
                )
            }
            composable("password") {
                CambiarContrasenaScreen(onBack = { navController.popBackStack() })
            }
            composable("notifications") {
                NotificacionesScreen(onBack = { navController.popBackStack() })
            }
            composable("privacy") {
                PrivacidadScreen(onBack = { navController.popBackStack() })
            }
            composable("support") {
                SoporteScreen(onBack = { navController.popBackStack() })
            }
            composable("sigilo") {
                FakeShutdownScreen(
                    onExitWithPin = {
                        navController.navigate("pin") {
                            popUpTo("sigilo") { inclusive = true }
                        }
                    }
                )
            }
            composable(
                route = "estado/{emergenciaId}",
                arguments = listOf(navArgument("emergenciaId") { type = NavType.StringType })
            ) { backStackEntry ->
                val emergenciaId = backStackEntry.arguments?.getString("emergenciaId") ?: ""
                EstadoEmergenciaScreen(emergenciaId = emergenciaId)
            }
        }
    }
}
