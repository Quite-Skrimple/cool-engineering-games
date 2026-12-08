package edu.arizona.observability;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.server.observation.ServerRequestObservationContext;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import io.micrometer.observation.ObservationPredicate;

class ServletTracingAutoConfigurationTest {

    private final ObservationPredicate predicate = new ServletTracingAutoConfiguration().ignoreActuatorRequests();

    @Test
    void healthChecksAreNotTraced() {
        assertThat(predicate.test("http.server.requests", requestFor("/actuator/health"))).isFalse();
    }

    @Test
    void apiRequestsAreTraced() {
        assertThat(predicate.test("http.server.requests", requestFor("/api/games"))).isTrue();
    }

    private static ServerRequestObservationContext requestFor(String path) {
        return new ServerRequestObservationContext(new MockHttpServletRequest("GET", path), new MockHttpServletResponse());
    }
}
