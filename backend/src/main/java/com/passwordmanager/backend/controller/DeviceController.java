package com.passwordmanager.backend.controller;

import com.passwordmanager.backend.entity.Device;
import com.passwordmanager.backend.service.CredentialService;
import com.passwordmanager.backend.service.DeviceService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/devices")
public class DeviceController {

    private final DeviceService deviceService;
    private final CredentialService credentialService;

    public DeviceController(DeviceService deviceService, CredentialService credentialService) {
        this.deviceService = deviceService;
        this.credentialService = credentialService;
    }

    @GetMapping("/{id}")
    public ResponseEntity<Device> getDevice(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(deviceService.getDevice(id, authentication.getName()));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Device> updateDevice(@PathVariable Long id,
                                               @RequestBody FolderController.CreateDeviceRequest request,
                                               Authentication authentication) {
        java.time.LocalDate supportDate = null;
        if (request.getSupportEndDate() != null && !request.getSupportEndDate().isBlank()) {
            supportDate = java.time.LocalDate.parse(request.getSupportEndDate());
        }
        return ResponseEntity.ok(deviceService.updateDevice(
                id,
                request.getHostname(),
                request.getModel(),
                request.getSerialNumber(),
                request.getCapacity(),
                request.getServiceTag(),
                supportDate,
                request.getConsolePort(),
                request.getIdracConfigured(),
                authentication.getName()
        ));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteDevice(@PathVariable Long id, Authentication authentication) {
        deviceService.deleteDevice(id, authentication.getName());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/credentials")
    public ResponseEntity<List<Map<String, Object>>> getCredentials(@PathVariable Long id,
                                                                    @RequestParam(required = false) Long datacenterId,
                                                                    Authentication authentication) {
        return ResponseEntity.ok(credentialService.getMaskedCredentialsForDevice(id, datacenterId, authentication.getName()));
    }

    @GetMapping("/{id}/fields")
    public ResponseEntity<List<Map<String, Object>>> getCustomFields(@PathVariable Long id,
                                                                     Authentication authentication) {
        return ResponseEntity.ok(deviceService.getDeviceFields(id, authentication.getName()));
    }
}
