package edu.arizona.observability;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.context.annotation.Bean;
import org.springframework.http.client.observation.ClientRequestObservationContext;

import io.micrometer.observation.ObservationPredicate;

/**
 * Keeps service discovery out of the traces: every service sends Eureka a heartbeat and fetches the registry
 * every few seconds.
 */
@AutoConfiguration
@ConditionalOnClass(ObservationPredicate.class)
public class DiscoveryTrafficAutoConfiguration {

    @Bean
    ObservationPredicate ignoreDiscoveryCalls() {
        return (name, context) -> !(context instanceof ClientRequestObservationContext request
                && request.getCarrier() != null
                && String.valueOf(request.getCarrier().getURI().getPath()).startsWith("/eureka"));
    }
}
