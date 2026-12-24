package com.chaclacayo.vecino.ui.perfil.options

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PrivacidadScreen(
    onBack: () -> Unit
) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Políticas de Privacidad", fontWeight = FontWeight.Bold) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Regresar")
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Color.White,
                    titleContentColor = Color(0xFF1E293B)
                )
            )
        },
        containerColor = Color.White
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(24.dp)
        ) {
            Text(
                text = "Última actualización: Noviembre 2024",
                color = Color.Gray,
                fontSize = 12.sp,
                modifier = Modifier.padding(bottom = 24.dp)
            )

            PrivacySection(
                title = "1. Uso de Datos Personales",
                content = "La información proporcionada (DNI, Nombre, Teléfono) es utilizada exclusivamente por la Sociedad Civil organizada para propósitos de verificación de identidad ciudadana y para brindar asistencia rápida ante situaciones de riesgo o emergencia. Sus datos no serán compartidos con terceros con fines comerciales."
            )

            PrivacySection(
                title = "2. Ubicación y GPS",
                content = "Esta aplicación recopila datos de ubicación precisos y aproximados únicamente cuando el usuario presiona los botones de emergencia (Serenazgo, Policía, Ambulancia, Bomberos). La ubicación se transmite de forma encriptada a la central para facilitar el despacho de unidades. La aplicación no rastrea su ubicación en segundo plano de manera continua si no hay una emergencia activa."
            )

            PrivacySection(
                title = "3. Retención de Información",
                content = "El historial de reportes y activaciones de emergencia se almacena de forma segura en nuestros servidores para fines de auditoría y mejora del servicio de seguridad ciudadana. Usted puede solicitar la eliminación de su cuenta comunicándose con los canales oficiales de soporte."
            )

            PrivacySection(
                title = "4. Consentimiento",
                content = "Al utilizar la aplicación 'Vecino Seguro', usted acepta los términos descritos en esta política y autoriza a la Sociedad Civil a procesar la información estrictamente necesaria para garantizar su seguridad y la de la comunidad."
            )
            
            Spacer(modifier = Modifier.height(32.dp))
        }
    }
}

@Composable
fun PrivacySection(title: String, content: String) {
    Column(modifier = Modifier.padding(bottom = 24.dp)) {
        Text(
            text = title,
            fontSize = 16.sp,
            fontWeight = FontWeight.Bold,
            color = Color(0xFF1E293B),
            modifier = Modifier.padding(bottom = 8.dp)
        )
        Text(
            text = content,
            fontSize = 14.sp,
            color = Color(0xFF475569),
            lineHeight = 22.sp
        )
    }
}
