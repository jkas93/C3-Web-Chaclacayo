package com.chaclacayo.patrullaje.ui.navigation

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
import androidx.compose.material.icons.automirrored.filled.Assignment
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.chaclacayo.patrullaje.data.remote.AuthService
import com.chaclacayo.patrullaje.ui.alerta.AlertaEntranteScreen
import com.chaclacayo.patrullaje.ui.auth.LoginScreen
import com.chaclacayo.patrullaje.ui.detalle.DetalleEmergenciaScreen
import com.chaclacayo.patrullaje.ui.home.HomeScreen
import com.chaclacayo.patrullaje.ui.perfil.PerfilScreen
import com.chaclacayo.patrullaje.ui.theme.BgApp
import com.chaclacayo.patrullaje.ui.theme.BorderSubtle
import com.chaclacayo.patrullaje.ui.theme.BrandPrimary
import com.chaclacayo.patrullaje.ui.theme.C3Shapes
import com.chaclacayo.patrullaje.ui.theme.TextSecondary
import com.chaclacayo.patrullaje.ui.turno.TurnoResumenScreen

@Composable
fun AppNavigation(
    authService: AuthService,
    pendingEmergenciaId: String? = null,
    pendingEmergenciaCoaccion: Boolean = false,
    onEmergencyConsumed: () -> Unit = {}
) {
    val navController = rememberNavController()
    val startDestination = if (authService.getLoggedUid() != null) "home" else "login"

    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry?.destination?.route

    val bottomBarRoutes = listOf("home", "turno", "perfil")

    LaunchedEffect(pendingEmergenciaId, currentRoute) {
        val emergenciaId = pendingEmergenciaId?.trim().orEmpty()
        if (emergenciaId.isNotEmpty()
            && authService.getLoggedUid() != null
            && currentRoute != null
            && currentRoute != "login"
        ) {
            navController.navigate("alerta/$emergenciaId?coaccion=$pendingEmergenciaCoaccion") {
                launchSingleTop = true
            }
            onEmergencyConsumed()
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(BgApp)
    ) {
        NavHost(
            navController = navController,
            startDestination = startDestination,
            modifier = Modifier.fillMaxSize()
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
            composable("turno") {
                TurnoResumenScreen(
                    onNavigateToDetalle = { emergenciaId ->
                        navController.navigate("detalle/$emergenciaId") {
                            launchSingleTop = true
                        }
                    },
                    onNavigateToHome = {
                        navController.navigate("home") {
                            popUpTo(navController.graph.startDestinationId) { saveState = true }
                            launchSingleTop = true
                            restoreState = true
                        }
                    }
                )
            }
            composable("perfil") {
                PerfilScreen(
                    onNavigateOut = {
                        navController.navigate("login") {
                            popUpTo("home") { inclusive = true }
                        }
                    }
                )
            }
            composable(
                route = "alerta/{emergenciaId}?coaccion={coaccion}",
                arguments = listOf(
                    navArgument("emergenciaId") { type = NavType.StringType },
                    navArgument("coaccion") {
                        type = NavType.BoolType
                        defaultValue = false
                    }
                )
            ) { backStackEntry ->
                val emergenciaId = backStackEntry.arguments?.getString("emergenciaId") ?: ""
                val coaccion = backStackEntry.arguments?.getBoolean("coaccion") ?: false
                AlertaEntranteScreen(
                    emergenciaId = emergenciaId,
                    initialCoaccion = coaccion,
                    onAceptar = {
                        navController.navigate("detalle/$emergenciaId") {
                            popUpTo("alerta/{emergenciaId}?coaccion={coaccion}") { inclusive = true }
                            launchSingleTop = true
                        }
                    },
                    onDescartar = { navController.popBackStack() }
                )
            }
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

        // Menú inferior en Isla Flotante sobre mapa continuo / contenido
        if (currentRoute in bottomBarRoutes) {
            PatrolFloatingNavIsland(
                currentRoute = currentRoute,
                onSelectRoute = { route ->
                    if (currentRoute != route) {
                        navController.navigate(route) {
                            popUpTo(navController.graph.startDestinationId) { saveState = true }
                            launchSingleTop = true
                            restoreState = true
                        }
                    }
                },
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding()
                    .padding(horizontal = 16.dp, vertical = 14.dp)
            )
        }
    }
}

@Composable
private fun PatrolFloatingNavIsland(
    currentRoute: String?,
    onSelectRoute: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .height(64.dp),
        shape = CircleShape,
        color = Color.White.copy(alpha = 0.96f),
        border = BorderStroke(1.dp, BorderSubtle),
        shadowElevation = 12.dp
    ) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(5.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IslandTabItem(
                label = "Mapa",
                icon = Icons.Default.Home,
                selected = currentRoute == "home",
                onClick = { onSelectRoute("home") },
                modifier = Modifier.weight(1f)
            )
            IslandTabItem(
                label = "Turno",
                icon = Icons.AutoMirrored.Filled.Assignment,
                selected = currentRoute == "turno",
                onClick = { onSelectRoute("turno") },
                modifier = Modifier.weight(1f)
            )
            IslandTabItem(
                label = "Perfil",
                icon = Icons.Default.Person,
                selected = currentRoute == "perfil",
                onClick = { onSelectRoute("perfil") },
                modifier = Modifier.weight(1f)
            )
        }
    }
}

@Composable
private fun IslandTabItem(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bgColor = if (selected) BrandPrimary else Color.Transparent
    val fgColor = if (selected) Color.White else TextSecondary

    Box(
        modifier = modifier
            .fillMaxHeight()
            .clip(C3Shapes.Pill)
            .background(bgColor)
            .semantics {
                this.selected = selected
                this.contentDescription = label
            }
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                role = Role.Tab,
                onClick = onClick
            ),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = fgColor,
                modifier = Modifier.size(20.dp)
            )
            Spacer(Modifier.height(2.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                fontSize = 12.sp,
                fontWeight = if (selected) FontWeight.Bold else FontWeight.SemiBold,
                color = fgColor,
                maxLines = 1
            )
        }
    }
}
