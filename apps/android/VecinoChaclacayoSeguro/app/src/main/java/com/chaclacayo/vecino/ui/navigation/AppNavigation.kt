package com.chaclacayo.vecino.ui.navigation

import android.app.Activity
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.outlined.History
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.chaclacayo.vecino.data.remote.AuthService
import com.chaclacayo.vecino.ui.auth.InitialAccessKeyScreen
import com.chaclacayo.vecino.ui.auth.LoginScreen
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
import com.chaclacayo.vecino.ui.theme.BgApp
import com.chaclacayo.vecino.ui.theme.BorderStrong
import com.chaclacayo.vecino.ui.theme.BrandInkOnPrimary
import com.chaclacayo.vecino.ui.theme.BrandPrimary
import com.chaclacayo.vecino.ui.theme.C3Border
import com.chaclacayo.vecino.ui.theme.C3Elevation
import com.chaclacayo.vecino.ui.theme.SurfaceCard
import com.chaclacayo.vecino.ui.theme.TextSecondary

private data class VecinoNavTab(
    val route: String,
    val label: String,
    val outlineIcon: ImageVector,
    val filledIcon: ImageVector
)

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
    val currentRoute = currentDestination?.route

    val bottomNavItems = remember {
        listOf(
            VecinoNavTab("home", "Inicio", Icons.Outlined.Home, Icons.Filled.Home),
            VecinoNavTab("historial", "Historial", Icons.Outlined.History, Icons.Filled.History),
            VecinoNavTab("perfil", "Perfil", Icons.Outlined.Person, Icons.Filled.Person)
        )
    }

    val showBottomNav = currentRoute in listOf("home", "historial", "perfil")
    val isStealth = currentRoute == "sigilo"
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as Activity).window
            WindowCompat.getInsetsController(window, view).apply {
                isAppearanceLightStatusBars = !isStealth
                isAppearanceLightNavigationBars = !isStealth
            }
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(if (isStealth) Color.Black else BgApp)
    ) {
        NavHost(
            navController = navController,
            startDestination = startDest,
            modifier = Modifier.fillMaxSize()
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
                HistorialScreen(
                    onOpenEstado = { emergenciaId ->
                        navController.navigate("estado/$emergenciaId")
                    }
                )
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
                EstadoEmergenciaScreen(
                    emergenciaId = emergenciaId,
                    onBack = { navController.popBackStack() }
                )
            }
        }

        if (showBottomNav) {
            VecinoFloatingNavIsland(
                tabs = bottomNavItems,
                isSelected = { route -> currentDestination?.hierarchy?.any { it.route == route } == true },
                onSelect = { route ->
                    navController.navigate(route) {
                        popUpTo(navController.graph.findStartDestination().id) {
                            saveState = true
                        }
                        launchSingleTop = true
                        restoreState = true
                    }
                },
                modifier = Modifier.align(Alignment.BottomCenter)
            )
        }
    }
}

@Composable
private fun VecinoFloatingNavIsland(
    tabs: List<VecinoNavTab>,
    isSelected: (String) -> Boolean,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 16.dp, vertical = 14.dp)
            .height(60.dp),
        shape = CircleShape,
        color = SurfaceCard.copy(alpha = 0.96f),
        border = BorderStroke(C3Border.Strong, BorderStrong),
        shadowElevation = C3Elevation.NavIsland
    ) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            tabs.forEach { tab ->
                val selected = isSelected(tab.route)
                val bg = if (selected) BrandPrimary else Color.Transparent
                val ink = if (selected) BrandInkOnPrimary else TextSecondary
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clip(CircleShape)
                        .background(bg)
                        .semantics {
                            this.selected = selected
                            contentDescription = tab.label
                        }
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                            role = Role.Tab,
                            onClick = { onSelect(tab.route) }
                        ),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    Icon(
                        imageVector = if (selected) tab.filledIcon else tab.outlineIcon,
                        contentDescription = null,
                        tint = ink,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = tab.label,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = ink,
                        maxLines = 1
                    )
                }
            }
        }
    }
}
