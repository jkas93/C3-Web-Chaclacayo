package com.chaclacayo.vecino.ui.perfil

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.chaclacayo.vecino.data.model.Usuario
import com.chaclacayo.vecino.data.remote.AuthService
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import java.io.ByteArrayOutputStream
import android.graphics.Bitmap
import android.util.Log
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.storage.FirebaseStorage
import com.google.firebase.storage.StorageMetadata
import kotlinx.coroutines.CancellationException
import javax.inject.Inject

sealed class PerfilUiState {
    object Loading : PerfilUiState()
    data class Success(val usuario: Usuario, val isUploadingPhoto: Boolean = false) : PerfilUiState()
    data class Error(val message: String) : PerfilUiState()
}

@HiltViewModel
class PerfilViewModel @Inject constructor(
    private val authService: AuthService,
    private val db: FirebaseFirestore,
    private val storage: FirebaseStorage
) : ViewModel() {

    private val _uiState = MutableStateFlow<PerfilUiState>(PerfilUiState.Loading)
    val uiState: StateFlow<PerfilUiState> = _uiState.asStateFlow()

    init {
        loadUserProfile()
    }

    fun loadUserProfile() {
        viewModelScope.launch {
            _uiState.value = PerfilUiState.Loading
            try {
                val usuario = authService.getUserProfile()
                if (usuario != null) {
                    _uiState.value = PerfilUiState.Success(usuario)
                } else {
                    _uiState.value = PerfilUiState.Error("No se encontró el perfil del usuario")
                }
            } catch (e: Exception) {
                _uiState.value = PerfilUiState.Error(e.message ?: "Error al cargar el perfil")
            }
        }
    }

    fun uploadProfilePhoto(bitmap: Bitmap) {
        val dni = authService.getLoggedDni() ?: return
        val uid = authService.getCurrentUserUid() ?: return
        val currentState = _uiState.value
        if (currentState is PerfilUiState.Success) {
            _uiState.value = currentState.copy(isUploadingPhoto = true)
        }
        
        viewModelScope.launch {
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

                val storageRef = storage.reference.child("vecinos_fotos/$uid.webp")
                storageRef.putBytes(data, metadata).await()
                val downloadUrl = storageRef.downloadUrl.await().toString()

                db.collection("usuarios").document(dni).update("fotoUrl", downloadUrl).await()

                loadUserProfile()
            } catch (ce: CancellationException) {
                throw ce
            } catch (e: Exception) {
                Log.e("PerfilViewModel", "Error uploading photo", e)
                val latest = _uiState.value
                if (latest is PerfilUiState.Success) {
                    _uiState.value = latest.copy(isUploadingPhoto = false)
                }
            }
        }
    }
}
