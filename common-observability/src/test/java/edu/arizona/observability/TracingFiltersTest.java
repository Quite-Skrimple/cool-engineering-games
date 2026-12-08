package edu.arizona.observability;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.client.observation.ClientRequestObservationContext;
import org.springframework.mock.http.client.MockClientHttpRequest;

import io.micrometer.observation.ObservationPredicate;

class TracingFiltersTest {

    private final ObservationPredicate discovery = new DiscoveryTrafficAutoConfiguration().ignoreDiscoveryCalls();

    @Test
    void eurekaHeartbeatsAreNotTraced() {
        assertThat(discovery.test("http.client.requests", call("http://discovery-server:8761/eureka/apps/delta")))
                .isFalse();
    }

    @Test
    void callsBetweenServicesAreTraced() {
        assertThat(discovery.test("http.client.requests", call("http://game-catalog-service/api/games/3"))).isTrue();
    }

    @Test
    void gatewaySpansAreNamedAfterTheEndpointNotTheRecord() {
        assertThat(ReactiveTracingAutoConfiguration.spanName("DELETE", "/api/games/42")).isEqualTo("http delete /api/games/{id}");
        assertThat(ReactiveTracingAutoConfiguration.spanName("PUT", "/api/games/42/approval"))
                .isEqualTo("http put /api/games/{id}/approval");
    }

    private static ClientRequestObservationContext call(String url) {
        return new ClientRequestObservationContext(new MockClientHttpRequest(HttpMethod.GET, URI.create(url)));
    }
}
