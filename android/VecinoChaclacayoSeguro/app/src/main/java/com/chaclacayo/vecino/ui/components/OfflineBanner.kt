package com.chaclacayo.vecino.ui.components

import androidx.compose.animation.*
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.chaclacayo.vecino.util.ConnectivityObserver
import com.chaclacayo.vecino.util.ConnectivityStatus

@Composable
fun OfflineBanner() {
    val context = LocalContext.current
    val observer = remember { ConnectivityObserver(context) }
    val status by observer.observe().collectAsState(initial = ConnectivityStatus.AVAILABLE)

    AnimatedVisibility(
        visible = status == ConnectivityStatus.UNAVAILABLE,
        enter = slideInVertically() + fadeIn(),
        exit = slideOutVertically() + fadeOut()
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFFFF9800))
                .padding(12.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = "⚠ Sin conexión — Su alerta se guardará localmente",
                color = Color.White,
                fontWeight = FontWeight.Bold,
                fontSize = 14.sp
            )
        }
    }
}
