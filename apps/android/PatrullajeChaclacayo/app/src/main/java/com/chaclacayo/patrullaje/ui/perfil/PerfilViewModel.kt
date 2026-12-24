package com.chaclacayo.patrullaje.ui.perfil

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.chaclacayo.patrullaje.data.remote.AuthService
import com.chaclacayo.patrullaje.data.repository.PatrullajeRepository
import com.google.firebase.firestore.FirebaseFirestore
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import java.io.ByteArrayOutputStream
import android.graphics.Bitmap
import android.util.Log
import com.google.firebase.storage.FirebaseStorage
import com.google.firebase.storage.StorageMetadata
import javax.inject.Inject

data class PerfilPatrulleroState(
    val nombre: String = "",
    val tipoServicio: String = "",
    val unidad: String = "",
    val placa: String = "-",
    val cip: String = "-",
    val emergenciasAtendidasHoy: Int = 0,
    val frenadasBruscasTotales: Int = 0,
    val estado: String = "FUERA_DE_SERVICIO",
    val fotoUrl: String? = null,
    val isLoading: Boolean = true,
    val isUploadingPhoto: Boolean = false,
    val photoMessage: String? = null,
    val isChangingPin: Boolean = false,
    val pinChangeMessage: String? = null
)

@HiltViewModel
class PerfilViewModel @Inject constructor(
    private val authService: AuthService,
    private val repository: PatrullajeRepository,
    private val db: FirebaseFirestore,
    private val storage: FirebaseStorage
) : ViewModel() {

    private val _uiState = MutableStateFlow(PerfilPatrulleroState())
    val uiState: StateFlow<PerfilPatrulleroState> = _uiState.asStateFlow()

    private var listenerRegistration: com.google.firebase.firestore.ListenerRegistration? = null

    init {
        loadPerfilData()
    }

    private fun loadPerfilData() {
        val uid = authService.getLoggedUid() ?: return
        
        listenerRegistration = db.collection("patrulleros").document(uid).addSnapshotListener { snapshot, error ->
            if (error != null) {
                _uiState.value = _uiState.value.copy(isLoading = false)
                return@addSnapshotListener
            }

            if (snapshot != null && snapshot.exists()) {
                _uiState.value = PerfilPatrulleroState(
                    nombre = snapshot.getString("nombre") ?: "Agente Sin Nombre",
                    tipoServicio = snapshot.getString("tipoServicio") ?: "POLICIA",
                    unidad = snapshot.getString("unidad") ?: "Unidad no asignada",
                    placa = snapshot.getString("placa") ?: "S/N",
                    cip = snapshot.getString("cip") ?: "-",
                    emergenciasAtendidasHoy = snapshot.getLong("emergenciasAtendidasHoy")?.toInt() ?: 0,
                    frenadasBruscasTotales = snapshot.getLong("frenadasBruscasTotales")?.toInt() ?: 0,
                    estado = snapshot.getString("estado") ?: "FUERA_DE_SERVICIO",
                    fotoUrl = snapshot.getString("fotoUrl"),
                    isLoading = false
                )
            }
        }
    }

    override fun onCleared() {
        super.onCleared()
        listenerRegistration?.remove()
    }

    fun logout(onNavigateOut: () -> Unit) {
        viewModelScope.launch {
            repository.cerrarSesionOperativa()
            onNavigateOut()
        }
    }

    fun uploadProfilePhoto(bitmap: Bitmap) {
        val uid = authService.getLoggedUid() ?: return
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isUploadingPhoto = true, photoMessage = null)
            try {
                // Comprimir a WebP
                val baos = ByteArrayOutputStream()
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) {
                    bitmap.compress(Bitmap.CompressFormat.WEBP_LOSSY, 70, baos)
                } else {
                    @Suppress("DEPRECATION")
                    bitmap.compress(Bitmap.CompressFormat.WEBP, 70, baos)
                }
                val data = baos.toByteArray()

                val metadata = StorageMetadata.Builder()
                    .setContentType("image/webp")
                    .build()

                val storageRef = storage.reference.child("patrulleros_fotos/$uid.webp")
                storageRef.putBytes(data, metadata).await()
                val downloadUrl = storageRef.downloadUrl.await().toString()

                db.collection("patrulleros").document(uid).update("fotoUrl", downloadUrl).await()
            } catch (ce: CancellationException) {
                throw ce
            } catch (e: Exception) {
                Log.e("PerfilViewModel", "Error uploading photo", e)
                _uiState.value = _uiState.value.copy(photoMessage = "No se pudo actualizar la foto de perfil.")
            } finally {
                _uiState.value = _uiState.value.copy(isUploadingPhoto = false)
            }
        }
    }

    fun changePin(newPin: String) {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isChangingPin = true, pinChangeMessage = null)
            try {
                val result = authService.updatePassword(newPin)
                if (result.isSuccess) {
                    _uiState.value = _uiState.value.copy(pinChangeMessage = "PIN actualizado correctamente")
                } else {
                    _uiState.value = _uiState.value.copy(pinChangeMessage = "Error: ${result.exceptionOrNull()?.message}")
                }
            } catch (e: Exception) {
                _uiState.value = _uiState.value.copy(pinChangeMessage = "Error inesperado")
            } finally {
                _uiState.value = _uiState.value.copy(isChangingPin = false)
            }
        }
    }

    fun clearPinMessage() {
        _uiState.value = _uiState.value.copy(pinChangeMessage = null)
    }
}
