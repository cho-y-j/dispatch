package com.dispatch.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "teams")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Team {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    // 공사팀 코드
    private String code;

    private String description;

    // 소속 회사
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    // 팀 생성자
    @Column(name = "created_by")
    private Long createdBy;

    // 팀 소속 멤버 목록
    @OneToMany(mappedBy = "team")
    @Builder.Default
    private List<User> members = new ArrayList<>();

    // 팀 단위 배차 요청 목록
    @OneToMany(mappedBy = "team")
    @Builder.Default
    private List<DispatchRequest> dispatchRequests = new ArrayList<>();

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;
}
