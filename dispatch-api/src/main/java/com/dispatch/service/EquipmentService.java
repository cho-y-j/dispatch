package com.dispatch.service;

import com.dispatch.dto.driver.DriverResponse;
import com.dispatch.entity.DispatchMatch;
import com.dispatch.entity.DriverGroup;
import com.dispatch.entity.Equipment;
import com.dispatch.entity.User;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.DispatchMatchRepository;
import com.dispatch.repository.DriverGroupRepository;
import com.dispatch.repository.EquipmentRepository;
import com.dispatch.repository.UserRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class EquipmentService {

    private final EquipmentRepository equipmentRepository;
    private final DriverGroupRepository driverGroupRepository;
    private final UserRepository userRepository;
    private final DispatchMatchRepository dispatchMatchRepository;
    private final LocalStorageService localStorageService;
    private final ObjectMapper objectMapper;

    private static final List<DispatchMatch.MatchStatus> ACTIVE_STATUSES = List.of(
            DispatchMatch.MatchStatus.ACCEPTED,
            DispatchMatch.MatchStatus.EN_ROUTE,
            DispatchMatch.MatchStatus.ARRIVED,
            DispatchMatch.MatchStatus.WORKING
    );

    private DriverGroup getDriverGroupForUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));
        DriverGroup driverGroup = user.getDriverGroup();
        if (driverGroup == null) {
            throw CustomException.notFound("소속 운송사/팀 정보를 찾을 수 없습니다");
        }
        return driverGroup;
    }

    private DriverGroup getOrCreateDriverGroupForUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));
        DriverGroup driverGroup = user.getDriverGroup();
        if (driverGroup == null) {
            driverGroup = DriverGroup.builder()
                    .name(user.getName() + " 운송")
                    .verificationStatus(DriverGroup.VerificationStatus.PENDING)
                    .status(DriverGroup.DriverGroupStatus.PENDING)
                    .build();
            driverGroupRepository.save(driverGroup);
            user.setDriverGroup(driverGroup);
            user.setOrgRole(User.OrgRole.MASTER);
            userRepository.save(user);
            log.info("Auto-created DriverGroup for user: userId={}, groupId={}", userId, driverGroup.getId());
        }
        return driverGroup;
    }

    @Transactional(readOnly = true)
    public List<DriverResponse.EquipmentInfo> getMyEquipments(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));
        DriverGroup driverGroup = user.getDriverGroup();
        if (driverGroup == null) {
            return List.of();
        }

        return equipmentRepository.findByDriverGroupAndStatus(driverGroup, Equipment.EquipmentStatus.ACTIVE).stream()
                .map(this::toEquipmentInfo)
                .toList();
    }

    /**
     * 조직 전체 장비 목록 (배정 장비 공급사 + 사용 중 여부 포함)
     */
    @Transactional(readOnly = true)
    public List<DriverResponse.EquipmentInfo> getGroupEquipments(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));
        DriverGroup driverGroup = user.getDriverGroup();
        if (driverGroup == null) {
            return List.of();
        }

        return equipmentRepository.findByDriverGroupWithAssignedDriver(driverGroup).stream()
                .map(this::toEquipmentInfoWithInUse)
                .toList();
    }

    /**
     * MASTER가 장비에 장비 공급사 배정
     */
    @Transactional
    public DriverResponse.EquipmentInfo assignDriver(Long userId, Long equipmentId, Long driverId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        if (user.getOrgRole() != User.OrgRole.MASTER) {
            throw CustomException.forbidden("조직 관리자(MASTER)만 장비 공급사를 배정할 수 있습니다");
        }

        DriverGroup driverGroup = user.getDriverGroup();
        if (driverGroup == null) {
            throw CustomException.notFound("소속 운송사/팀 정보를 찾을 수 없습니다");
        }

        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> CustomException.notFound("장비를 찾을 수 없습니다"));

        if (!equipment.getDriverGroup().getId().equals(driverGroup.getId())) {
            throw CustomException.forbidden("소속 조직의 장비만 관리할 수 있습니다");
        }

        User driver = userRepository.findById(driverId)
                .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

        if (driver.getDriverGroup() == null ||
            !driver.getDriverGroup().getId().equals(driverGroup.getId())) {
            throw CustomException.forbidden("같은 조직의 장비 공급사만 배정할 수 있습니다");
        }

        equipment.setAssignedDriver(driver);
        log.info("Driver assigned to equipment: equipmentId={}, driverId={}, by={}",
                equipmentId, driverId, userId);

        return toEquipmentInfoWithInUse(equipment);
    }

    /**
     * MASTER가 장비의 장비 공급사 배정 해제
     */
    @Transactional
    public DriverResponse.EquipmentInfo unassignDriver(Long userId, Long equipmentId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> CustomException.notFound("사용자를 찾을 수 없습니다"));

        if (user.getOrgRole() != User.OrgRole.MASTER) {
            throw CustomException.forbidden("조직 관리자(MASTER)만 배정을 해제할 수 있습니다");
        }

        DriverGroup driverGroup = user.getDriverGroup();
        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> CustomException.notFound("장비를 찾을 수 없습니다"));

        if (!equipment.getDriverGroup().getId().equals(driverGroup.getId())) {
            throw CustomException.forbidden("소속 조직의 장비만 관리할 수 있습니다");
        }

        equipment.setAssignedDriver(null);
        log.info("Driver unassigned from equipment: equipmentId={}, by={}", equipmentId, userId);

        return toEquipmentInfoWithInUse(equipment);
    }

    @Transactional
    public DriverResponse.EquipmentInfo addEquipment(Long userId, Equipment.EquipmentType type,
                                                      String model, String tonnage,
                                                      Double maxHeight, String vehicleNumber,
                                                      Integer productionYear, java.time.LocalDate registrationDate) {
        DriverGroup driverGroup = getOrCreateDriverGroupForUser(userId);

        Equipment equipment = Equipment.builder()
                .driverGroup(driverGroup)
                .type(type)
                .model(model != null ? model : "")
                .tonnage(tonnage)
                .maxHeight(maxHeight)
                .vehicleNumber(vehicleNumber)
                .status(Equipment.EquipmentStatus.ACTIVE)
                .build();

        Equipment saved = equipmentRepository.save(equipment);
        log.info("Equipment added: equipmentId={}, driverGroupId={}, type={}",
                saved.getId(), driverGroup.getId(), type);

        return toEquipmentInfo(saved);
    }

    @Transactional
    public DriverResponse.EquipmentInfo updateEquipment(Long userId, Long equipmentId,
                                                         Equipment.EquipmentType type,
                                                         String model, String tonnage,
                                                         Double maxHeight, String vehicleNumber) {
        DriverGroup driverGroup = getDriverGroupForUser(userId);

        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> CustomException.notFound("장비를 찾을 수 없습니다"));

        if (!equipment.getDriverGroup().getId().equals(driverGroup.getId())) {
            throw CustomException.forbidden("소속 조직의 장비만 수정할 수 있습니다");
        }

        if (type != null) equipment.setType(type);
        if (model != null) equipment.setModel(model);
        if (tonnage != null) equipment.setTonnage(tonnage);
        if (maxHeight != null) equipment.setMaxHeight(maxHeight);
        if (vehicleNumber != null) equipment.setVehicleNumber(vehicleNumber);

        log.info("Equipment updated: equipmentId={}, driverGroupId={}", equipmentId, driverGroup.getId());

        return toEquipmentInfo(equipment);
    }

    @Transactional
    public void deleteEquipment(Long userId, Long equipmentId) {
        DriverGroup driverGroup = getDriverGroupForUser(userId);

        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> CustomException.notFound("장비를 찾을 수 없습니다"));

        if (!equipment.getDriverGroup().getId().equals(driverGroup.getId())) {
            throw CustomException.forbidden("소속 조직의 장비만 삭제할 수 있습니다");
        }

        // 진행 중인 배차가 있으면 삭제 불가
        if (dispatchMatchRepository.findActiveByEquipmentId(equipmentId, ACTIVE_STATUSES).isPresent()) {
            throw CustomException.badRequest("현재 진행 중인 배차가 있어 삭제할 수 없습니다");
        }

        // 배차 이력이 있으면 INACTIVE 처리, 없으면 실제 삭제
        if (dispatchMatchRepository.existsByEquipmentId(equipmentId)) {
            equipment.setStatus(Equipment.EquipmentStatus.INACTIVE);
            log.info("Equipment deactivated (has dispatch history): equipmentId={}, driverGroupId={}", equipmentId, driverGroup.getId());
        } else {
            equipmentRepository.delete(equipment);
            log.info("Equipment deleted: equipmentId={}, driverGroupId={}", equipmentId, driverGroup.getId());
        }
    }

    @Transactional
    public String addEquipmentImage(Long userId, Long equipmentId, MultipartFile file) {
        DriverGroup driverGroup = getDriverGroupForUser(userId);

        Equipment equipment = equipmentRepository.findById(equipmentId)
                .orElseThrow(() -> CustomException.notFound("장비를 찾을 수 없습니다"));

        if (!equipment.getDriverGroup().getId().equals(driverGroup.getId())) {
            throw CustomException.forbidden("소속 조직의 장비만 수정할 수 있습니다");
        }

        try {
            String subDir = "equipments/" + equipmentId;
            String relativePath = localStorageService.storeFile(file, subDir);
            String imageUrl = localStorageService.getFileUrl(relativePath);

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
        return DriverResponse.EquipmentInfo.builder()
                .id(e.getId())
                .type(e.getType())
                .typeName(e.getType().getDisplayName())
                .model(e.getModel())
                .tonnage(e.getTonnage())
                .maxHeight(e.getMaxHeight())
                .vehicleNumber(e.getVehicleNumber())
                .status(e.getStatus())
                .assignedDriverId(e.getAssignedDriver() != null ? e.getAssignedDriver().getId() : null)
                .assignedDriverName(e.getAssignedDriver() != null ? e.getAssignedDriver().getName() : null)
                .assignedDriverPhone(e.getAssignedDriver() != null ? e.getAssignedDriver().getPhone() : null)
                .build();
    }

    private DriverResponse.EquipmentInfo toEquipmentInfoWithInUse(Equipment e) {
        boolean inUse = dispatchMatchRepository.findActiveByEquipmentId(e.getId(), ACTIVE_STATUSES).isPresent();
        return DriverResponse.EquipmentInfo.builder()
                .id(e.getId())
                .type(e.getType())
                .typeName(e.getType().getDisplayName())
                .model(e.getModel())
                .tonnage(e.getTonnage())
                .maxHeight(e.getMaxHeight())
                .vehicleNumber(e.getVehicleNumber())
                .status(e.getStatus())
                .assignedDriverId(e.getAssignedDriver() != null ? e.getAssignedDriver().getId() : null)
                .assignedDriverName(e.getAssignedDriver() != null ? e.getAssignedDriver().getName() : null)
                .assignedDriverPhone(e.getAssignedDriver() != null ? e.getAssignedDriver().getPhone() : null)
                .inUse(inUse)
                .build();
    }
}
