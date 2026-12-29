FROM node:24-bookworm-slim AS ui
WORKDIR /ui
RUN npm install -g pnpm@11.25.0
COPY frontend/package.json frontend/pnpm-lock.yaml frontend/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY frontend/ .
RUN pnpm build

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS api
WORKDIR /source
COPY backend/ShelfWise.csproj .
RUN dotnet restore
COPY backend/ .
RUN dotnet publish -c Release --no-restore -o /publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=api /publish .
COPY --from=ui /ui/dist ./wwwroot
USER app
EXPOSE 8080
ENTRYPOINT ["dotnet","ShelfWise.dll"]
