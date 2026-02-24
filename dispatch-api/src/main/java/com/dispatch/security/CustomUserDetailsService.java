package com.dispatch.security;

import com.dispatch.entity.User;
import com.dispatch.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    @Override
    public UserDetails loadUserByUsername(String identifier) throws UsernameNotFoundException {
        // 전화번호 형식이면 전화번호로 조회, 아니면 이메일로 조회
        String normalized = identifier.replaceAll("-", "");
        User user;
        if (normalized.matches("^01[0-9]{8,9}$")) {
            user = userRepository.findByPhone(normalized)
                    .orElseThrow(() -> new UsernameNotFoundException("User not found with phone: " + identifier));
        } else {
            user = userRepository.findByEmail(identifier)
                    .orElseThrow(() -> new UsernameNotFoundException("User not found with email: " + identifier));
        }

        return new CustomUserDetails(user);
    }
}
