package project.ss13.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import project.ss13.exception.BadRequestException;
import project.ss13.exception.ResourceNotFoundException;
import project.ss13.model.*;
import project.ss13.repository.*;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ManagementService {

    private final BranchRepository branchRepository;
    private final RoomTypeRepository roomTypeRepository;
    private final RoomRepository roomRepository;
    private final ServiceItemRepository serviceItemRepository;
    private final InvoiceRepository invoiceRepository;
    private final BookingRepository bookingRepository;

    @Transactional
    public Branch createBranch(Branch branch) {
        return branchRepository.save(branch);
    }

    public List<Branch> getAllBranches() {
        return branchRepository.findAll();
    }

    @Transactional
    public RoomType createRoomType(RoomType roomType) {
        if (roomTypeRepository.findByName(roomType.getName()).isPresent()) {
            throw new BadRequestException("Room type already exists with name: " + roomType.getName());
        }
        return roomTypeRepository.save(roomType);
    }

    public List<RoomType> getAllRoomTypes() {
        return roomTypeRepository.findAll();
    }

    @Transactional
    public Room createRoom(Long branchId, Long roomTypeId, String roomName) {
        Branch branch = branchRepository.findById(branchId)
                .orElseThrow(() -> new ResourceNotFoundException("Branch not found"));
        RoomType roomType = roomTypeRepository.findById(roomTypeId)
                .orElseThrow(() -> new ResourceNotFoundException("Room type not found"));

        Room room = Room.builder()
                .name(roomName)
                .branch(branch)
                .roomType(roomType)
                .status("AVAILABLE")
                .build();

        return roomRepository.save(room);
    }

    public List<Room> getRoomsByBranch(Long branchId) {
        return roomRepository.findByBranchId(branchId);
    }

    @Transactional
    public ServiceItem createServiceItem(ServiceItem item) {
        if (serviceItemRepository.findByName(item.getName()).isPresent()) {
            throw new BadRequestException("Service item already exists with name: " + item.getName());
        }
        return serviceItemRepository.save(item);
    }

    @Transactional
    public ServiceItem addStock(Long itemId, int quantity) {
        ServiceItem item = serviceItemRepository.findById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("Service item not found"));
        if (quantity < 0) {
            throw new BadRequestException("Quantity to add must be positive");
        }
        item.setStock(item.getStock() + quantity);
        return serviceItemRepository.save(item);
    }

    public List<ServiceItem> getAllServiceItems() {
        return serviceItemRepository.findAll();
    }

    public Map<String, Object> getChainSummaryReport() {
        List<Invoice> paidInvoices = invoiceRepository.findAll().stream()
                .filter(i -> "PAID".equals(i.getStatus()))
                .toList();

        double totalRevenue = paidInvoices.stream().mapToDouble(Invoice::getTotalAmount).sum();
        double roomRevenue = paidInvoices.stream().mapToDouble(Invoice::getRoomCharge).sum();
        double serviceRevenue = paidInvoices.stream().mapToDouble(Invoice::getServiceCharge).sum();

        long activeCheckIns = bookingRepository.findByStatus("CHECKED_IN").size();
        long totalRooms = roomRepository.count();
        long occupiedRooms = roomRepository.findByStatus("OCCUPIED").size();

        double occupancyRate = totalRooms > 0 ? (double) occupiedRooms / totalRooms * 100.0 : 0.0;

        Map<String, Object> report = new HashMap<>();
        report.put("totalRevenue", Math.round(totalRevenue * 100.0) / 100.0);
        report.put("roomRevenue", Math.round(roomRevenue * 100.0) / 100.0);
        report.put("serviceRevenue", Math.round(serviceRevenue * 100.0) / 100.0);
        report.put("activeCheckInsCount", activeCheckIns);
        report.put("totalRooms", totalRooms);
        report.put("occupiedRooms", occupiedRooms);
        report.put("occupancyRatePercent", Math.round(occupancyRate * 100.0) / 100.0);

        return report;
    }
}
