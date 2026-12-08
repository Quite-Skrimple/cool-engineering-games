package edu.arizona.observability;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.http.server.reactive.observation.DefaultServerRequestObservationConvention;
import org.springframework.http.server.reactive.observation.ServerRequestObservationContext;
import org.springframework.http.server.reactive.observation.ServerRequestObservationConvention;

import io.micrometer.observation.ObservationPredicate;

/** The health-check filter for the reactive gateway, and readable names for its spans. */
@AutoConfiguration
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.REACTIVE)
@ConditionalOnClass(ObservationPredicate.class)
public class ReactiveTracingAutoConfiguration {

    @Bean
    ObservationPredicate ignoreActuatorRequests() {
        return (name, context) -> !(context instanceof ServerRequestObservationContext request
                && request.getCarrier().getPath().value().startsWith("/actuator"));
    }

    /**
     * The gateway only forwards, so by default every one of its spans is called just "http get". Naming them
     * after the path makes the trace list readable; numbers are replaced so each endpoint has one name.
     */
    @Bean
    ServerRequestObservationConvention namedByPath() {
        return new DefaultServerRequestObservationConvention() {
            @Override
            public String getContextualName(ServerRequestObservationContext context) {
                return spanName(context.getCarrier().getMethod().name(), context.getCarrier().getPath().value());
            }
        };
    }

    static String spanName(String method, String path) {
        return "http " + method.toLowerCase() + " " + path.replaceAll("/\\d+(?=/|$)", "/{id}");
    }
}
