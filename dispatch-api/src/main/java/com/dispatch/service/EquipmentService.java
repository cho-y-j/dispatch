package com.dispatch.service;

import com.dispatch.dto.driver.DriverResponse;
import com.dispatch.entity.Driver;
import com.dispatch.entity.Equipment;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.DriverRepository;
import com.dispatch.repository.EquipmentRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class EquipmentService {

    private final EquipmentRepository equipmentRepository;
    private final DriverRepository driverRepository;
    private final LocalStorageService localStorageService;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public List<DriverResponse.EquipmentInfo> getMyEquipments(Long userId) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        return equipmentRepository.findByDriver(driver).stream()
                .map(this::toEquipmentInfo)
                .toList();
    }

    @Transactional
    public DriverResponse.EquipmentInfo addEquipment(Long userId, Equipment.EquipmentType type,
                                                      String model, String tonnage,
                                                      Double maxHeight, String vehicleNumber,
                                                      Integer productionYear, LocalDate registrationDate) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        Equipment equipment = Equipment.builder()
                .driver(driver)
                .type(type)
                .model(model != null ? model : "")
                .tonnage(tonnage)
                .maxHeight(maxHeight)
                .vehicleNumber(vehicleNumber)
                .productionYear(productionYear)
                .registrationDate(registrationDate)
                .status(Equipment.EquipmentStatus.ACTIVE)
                .build();

        Equipment saved = equipmentRepository.save(equipment);
        log.info("Equipment added: equipmentId={}, driverId={}, type={}, productionYear={}",
                saved.getId(), driver.getId(), type, productionYear);

        return toEquipmentInfo(saved);
    }

    @Transactional
    public DriverResponse.EquipmentInfo updateEquipment(Long userId, Long equipmentId,
                                                         Equipment.EquipmentType type,
                                                         String model, String tonnage,
                                                         Double maxHeight, String vehicleNumber) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> CustomException.notFound("장비를 찾을 수 없습니다"));

        if (!equipment.getDriver().getId().equals(driver.getId())) {
            throw CustomException.forbidden("본인의 장비만 수정할 수 있습니다");
        }

        if (type != null) equipment.setType(type);
        if (model != null) equipment.setModel(model);
        if (tonnage != null) equipment.setTonnage(tonnage);
        if (maxHeight != null) equipment.setMaxHeight(maxHeight);
        if (vehicleNumber != null) equipment.setVehicleNumber(vehicleNumber);

        log.info("Equipment updated: equipmentId={}, driverId={}", equipmentId, driver.getId());

        return toEquipmentInfo(equipment);
    }

    @Transactional
    public void deleteEquipment(Long userId, Long equipmentId) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> CustomException.notFound("장비를 찾을 수 없습니다"));

        if (!equipment.getDriver().getId().equals(driver.getId())) {
            throw CustomException.forbidden("본인의 장비만 삭제할 수 있습니다");
        }

        equipmentRepository.delete(equipment);
        log.info("Equipment deleted: equipmentId={}, driverId={}", equipmentId, driver.getId());
    }

    @Transactional
    public String addEquipmentImage(Long userId, Long equipmentId, MultipartFile file) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> CustomException.notFound("장비를 찾을 수 없습니다"));

        if (!equipment.getDriver().getId().equals(driver.getId())) {
            throw CustomException.forbidden("본인의 장비만 수정할 수 있습니다");
        }

        try {
            // 이미지 저장
            String subDir = "equipments/" + equipmentId;
            String relativePath = localStorageService.storeFile(file, subDir);
            String imageUrl = localStorageService.getFileUrl(relativePath);

            // 기존 이미지 목록에 추가
            List<String> images = new ArrayList<>();
            if (equipment.getImages() != null && !equipment.getImages().isEmpty()) {
                images = objectMapper.readValue(equipment.getImages(), new TypeReference<List<String>>() {});
            }
            images.add(imageUrl);
            equipment.setImages(objectMapper.writeValueAsString(images));

            log.info("Equipment image added: equipmentId={}, imageUrl={}", equipmentId, imageUrl);
            return imageUrl;
        } catch (Exception e) {
            log.error("Failed to upload equipment image", e);
            throw CustomException.serverError("이미지 업로드에 실패했습니다");
        }
    }

    private DriverResponse.EquipmentInfo toEquipmentInfo(Equipment e) {
        List<String> images = new ArrayList<>();
        if (e.getImages() != null && !e.getImages().isEmpty()) {
            try {
                images = objectMapper.readValue(e.getImages(), new TypeReference<List<String>>() {});
            } catch (Exception ex) {
                log.warn("Failed to parse equipment images: {}", e.getImages());
            }
        }
        return DriverResponse.EquipmentInfo.builder()
                .id(e.getId())
                .type(e.getType())
                .typeName(e.getType().getDisplayName())
                .model(e.getModel())
                .tonnage(e.getTonnage())
                .maxHeight(e.getMaxHeight())
                .vehicleNumber(e.getVehicleNumber())
                .productionYear(e.getProductionYear())
                .registrationDate(e.getRegistrationDate())
                .status(e.getStatus())
                .images(images)
                .build();
    }
}
