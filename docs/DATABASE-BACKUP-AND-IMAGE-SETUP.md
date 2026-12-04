# VahanHub database, images and backup setup

## Current-state compatibility
The current application stores feature records in `dbo.EntityRecords` as JSON and users in `dbo.Users`. This change is designed as an additive relational foundation. Do not drop or rename either legacy table. The relational schema includes `ExtraData` JSON columns so fields not yet mapped to dedicated columns are not lost.

## Image storage
The API stores uploaded images under `LocalApi/wwwroot/uploads`. Use separate folders by entity and owner:
- `uploads/brands/{brand-guid}/`
- `uploads/cars/{vehicle-guid}/main/`, `gallery/`, `variants/`
- `uploads/bikes/{vehicle-guid}/`
- `uploads/scooters/{vehicle-guid}/`
- `uploads/electric-vehicles/{vehicle-guid}/`
- `uploads/commercial-vehicles/{vehicle-guid}/`
- `uploads/reviews/{review-guid}/`
- `uploads/news/{article-guid}/`

Store only the relative URL in SQL, for example `/uploads/cars/{vehicle-guid}/gallery/{file}.webp`. Back up the entire `wwwroot/uploads` directory with the database. A database backup alone does not contain these binary files. The API returns a relative URL so the same database can be restored under a different domain.

## Applying the relational schema safely
1. Take a SQL Server full backup using the hosting control panel or a SQL Server account with BACKUP DATABASE permission.
2. Restore that backup to a separate test database.
3. Run `database/VahanHub.RelationalSchema.sql` against the test database.
4. Verify that legacy `EntityRecords` and `Users` still exist and row counts are unchanged.
5. Run and verify a data migration from legacy JSON into relational tables before switching API reads/writes. Do not delete legacy rows during this stage.
6. Only after feature-by-feature parity tests and a second verified backup should the app be switched to relational reads/writes.

The schema script is additive and does not migrate legacy JSON rows by itself. The production migration must map each entity type and preserve its legacy ID. Never run an untested destructive migration on the live database.

## Full backup package
Recommended ZIP layout:
```
VahanHub-Full-Backup/
  Database/VahanHub.bak
  Database/DatabaseSchema.sql
  Database/DatabaseData/
  Uploads/                 (complete wwwroot/uploads tree)
  Configuration/           (sample settings only; no secrets)
  BackupManifest.json
  Checksums.txt
  RestoreInstructions.md
```
Use a separate protected location for database credentials and JWT signing keys. Do not put secrets or password hashes in a public export. Restrict backup/restore endpoints to administrators and protect the archive as sensitive data.

## Restore on another server
1. Create a SQL Server database and restore `VahanHub.bak` (same or newer SQL Server major version).
2. Extract the ZIP's `Uploads` contents into the API's `wwwroot/uploads` directory, preserving folder names.
3. Deploy the same application release.
4. Configure `ConnectionStrings__DefaultConnection`, JWT key/issuer/audience and allowed frontend origins through the new host's secure configuration.
5. Verify sample vehicle pages, variant specifications, galleries, reviews and admin uploads before switching DNS.

## Hosting note
Some shared SQL Server hosts do not grant `BACKUP DATABASE` permission. In that case, use the host's backup/download feature for the native `.bak`, and use a separate admin-only logical export for portable ZIP. Do not assume a web app can create a native `.bak` on shared hosting.
