package project.ss13.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import project.ss13.model.Branch;

@Repository
public interface BranchRepository extends JpaRepository<Branch, Long> {
}
