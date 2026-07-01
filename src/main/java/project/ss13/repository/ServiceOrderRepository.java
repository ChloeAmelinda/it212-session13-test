package project.ss13.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import project.ss13.model.ServiceOrder;
import java.util.List;

@Repository
public interface ServiceOrderRepository extends JpaRepository<ServiceOrder, Long> {
    List<ServiceOrder> findByBookingId(Long bookingId);
    List<ServiceOrder> findByBookingIdAndStatus(Long bookingId, String status);
}
