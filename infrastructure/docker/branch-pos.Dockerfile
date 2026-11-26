FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /workspace
COPY pom.xml .
COPY shared-domain ./shared-domain
COPY head-office ./head-office
COPY branch-pos ./branch-pos
RUN mvn -pl branch-pos -am package -DskipTests

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN mkdir -p /data/branch
COPY --from=build /workspace/branch-pos/target/*.jar app.jar
EXPOSE 8081
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]
