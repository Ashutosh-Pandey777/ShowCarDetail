/*
 VahanHub relational schema foundation
 Safe additive script: does not drop or alter legacy EntityRecords or Users.
 Run against a BACKUP/clone first, then production only after verification.
*/
SET XACT_ABORT ON;
BEGIN TRANSACTION;

IF OBJECT_ID('dbo.Brands','U') IS NULL
CREATE TABLE dbo.Brands (
    Id uniqueidentifier NOT NULL CONSTRAINT PK_Brands PRIMARY KEY,
    Name nvarchar(160) NOT NULL,
    Slug nvarchar(180) NULL,
    VehicleType nvarchar(40) NOT NULL,
    LogoUrl nvarchar(1000) NULL,
    WebsiteUrl nvarchar(1000) NULL,
    Country nvarchar(100) NULL,
    ExtraData nvarchar(max) NOT NULL CONSTRAINT DF_Brands_ExtraData DEFAULT N'{}',
    LegacyEntityRecordId uniqueidentifier NULL,
    CreatedDate datetime2 NOT NULL CONSTRAINT DF_Brands_Created DEFAULT SYSUTCDATETIME(),
    UpdatedDate datetime2 NOT NULL CONSTRAINT DF_Brands_Updated DEFAULT SYSUTCDATETIME(),
    CONSTRAINT CK_Brands_ExtraData CHECK (ISJSON(ExtraData)=1)
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='UX_Brands_Type_Name' AND object_id=OBJECT_ID('dbo.Brands'))
 CREATE UNIQUE INDEX UX_Brands_Type_Name ON dbo.Brands(VehicleType, Name);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='UX_Brands_LegacyId' AND object_id=OBJECT_ID('dbo.Brands'))
 CREATE UNIQUE INDEX UX_Brands_LegacyId ON dbo.Brands(LegacyEntityRecordId) WHERE LegacyEntityRecordId IS NOT NULL;

IF OBJECT_ID('dbo.Vehicles','U') IS NULL
CREATE TABLE dbo.Vehicles (
    Id uniqueidentifier NOT NULL CONSTRAINT PK_Vehicles PRIMARY KEY,
    BrandId uniqueidentifier NULL,
    VehicleType nvarchar(40) NOT NULL,
    Name nvarchar(200) NOT NULL,
    Slug nvarchar(220) NULL,
    ModelName nvarchar(200) NULL,
    Condition nvarchar(40) NULL,
    BodyType nvarchar(100) NULL,
    FuelType nvarchar(100) NULL,
    Transmission nvarchar(100) NULL,
    Price decimal(18,2) NULL,
    OnRoadPrice decimal(18,2) NULL,
    LaunchYear int NULL,
    City nvarchar(120) NULL,
    Description nvarchar(max) NULL,
    MainImageUrl nvarchar(1200) NULL,
    ExtraData nvarchar(max) NOT NULL CONSTRAINT DF_Vehicles_ExtraData DEFAULT N'{}',
    LegacyEntityRecordId uniqueidentifier NULL,
    IsActive bit NOT NULL CONSTRAINT DF_Vehicles_IsActive DEFAULT 1,
    CreatedDate datetime2 NOT NULL CONSTRAINT DF_Vehicles_Created DEFAULT SYSUTCDATETIME(),
    UpdatedDate datetime2 NOT NULL CONSTRAINT DF_Vehicles_Updated DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Vehicles_Brands FOREIGN KEY(BrandId) REFERENCES dbo.Brands(Id),
    CONSTRAINT CK_Vehicles_ExtraData CHECK (ISJSON(ExtraData)=1)
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='IX_Vehicles_Type_Name' AND object_id=OBJECT_ID('dbo.Vehicles'))
 CREATE INDEX IX_Vehicles_Type_Name ON dbo.Vehicles(VehicleType, Name);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='UX_Vehicles_LegacyId' AND object_id=OBJECT_ID('dbo.Vehicles'))
 CREATE UNIQUE INDEX UX_Vehicles_LegacyId ON dbo.Vehicles(LegacyEntityRecordId) WHERE LegacyEntityRecordId IS NOT NULL;

IF OBJECT_ID('dbo.VehicleVariants','U') IS NULL
CREATE TABLE dbo.VehicleVariants (
    Id uniqueidentifier NOT NULL CONSTRAINT PK_VehicleVariants PRIMARY KEY,
    VehicleId uniqueidentifier NOT NULL,
    Name nvarchar(200) NOT NULL,
    Generation nvarchar(120) NULL,
    FuelType nvarchar(100) NULL,
    Transmission nvarchar(100) NULL,
    Price decimal(18,2) NULL,
    ExtraData nvarchar(max) NOT NULL CONSTRAINT DF_VehicleVariants_Extra DEFAULT N'{}',
    LegacyKey nvarchar(200) NULL,
    SortOrder int NOT NULL CONSTRAINT DF_VehicleVariants_Sort DEFAULT 0,
    CreatedDate datetime2 NOT NULL CONSTRAINT DF_VehicleVariants_Created DEFAULT SYSUTCDATETIME(),
    UpdatedDate datetime2 NOT NULL CONSTRAINT DF_VehicleVariants_Updated DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_VehicleVariants_Vehicles FOREIGN KEY(VehicleId) REFERENCES dbo.Vehicles(Id) ON DELETE CASCADE,
    CONSTRAINT CK_VehicleVariants_Extra CHECK (ISJSON(ExtraData)=1)
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='IX_VehicleVariants_VehicleId' AND object_id=OBJECT_ID('dbo.VehicleVariants')) CREATE INDEX IX_VehicleVariants_VehicleId ON dbo.VehicleVariants(VehicleId);

IF OBJECT_ID('dbo.SpecificationSections','U') IS NULL
CREATE TABLE dbo.SpecificationSections (
    Id uniqueidentifier NOT NULL CONSTRAINT PK_SpecificationSections PRIMARY KEY,
    VehicleId uniqueidentifier NULL,
    VariantId uniqueidentifier NULL,
    Name nvarchar(160) NOT NULL,
    SortOrder int NOT NULL CONSTRAINT DF_SpecSections_Sort DEFAULT 0,
    CONSTRAINT FK_SpecSections_Vehicles FOREIGN KEY(VehicleId) REFERENCES dbo.Vehicles(Id) ON DELETE CASCADE,
    CONSTRAINT FK_SpecSections_Variants FOREIGN KEY(VariantId) REFERENCES dbo.VehicleVariants(Id)
);
IF OBJECT_ID('dbo.VehicleSpecifications','U') IS NULL
CREATE TABLE dbo.VehicleSpecifications (
    Id uniqueidentifier NOT NULL CONSTRAINT PK_VehicleSpecifications PRIMARY KEY,
    SectionId uniqueidentifier NOT NULL,
    Name nvarchar(180) NOT NULL,
    Value nvarchar(max) NULL,
    Unit nvarchar(60) NULL,
    ValueType nvarchar(40) NULL,
    SortOrder int NOT NULL CONSTRAINT DF_VehicleSpecs_Sort DEFAULT 0,
    CONSTRAINT FK_VehicleSpecs_Sections FOREIGN KEY(SectionId) REFERENCES dbo.SpecificationSections(Id) ON DELETE CASCADE
);

IF OBJECT_ID('dbo.VehicleImages','U') IS NULL
CREATE TABLE dbo.VehicleImages (
    Id uniqueidentifier NOT NULL CONSTRAINT PK_VehicleImages PRIMARY KEY,
    VehicleId uniqueidentifier NULL,
    VariantId uniqueidentifier NULL,
    ImageUrl nvarchar(1200) NOT NULL,
    ImageType nvarchar(40) NOT NULL,
    AltText nvarchar(300) NULL,
    SortOrder int NOT NULL CONSTRAINT DF_VehicleImages_Sort DEFAULT 0,
    IsPrimary bit NOT NULL CONSTRAINT DF_VehicleImages_Primary DEFAULT 0,
    CreatedDate datetime2 NOT NULL CONSTRAINT DF_VehicleImages_Created DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_VehicleImages_Vehicles FOREIGN KEY(VehicleId) REFERENCES dbo.Vehicles(Id) ON DELETE CASCADE,
    CONSTRAINT FK_VehicleImages_Variants FOREIGN KEY(VariantId) REFERENCES dbo.VehicleVariants(Id)
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='IX_VehicleImages_VehicleId' AND object_id=OBJECT_ID('dbo.VehicleImages')) CREATE INDEX IX_VehicleImages_VehicleId ON dbo.VehicleImages(VehicleId, ImageType, SortOrder);

IF OBJECT_ID('dbo.VehicleColours','U') IS NULL
CREATE TABLE dbo.VehicleColours (
    Id uniqueidentifier NOT NULL CONSTRAINT PK_VehicleColours PRIMARY KEY,
    VehicleId uniqueidentifier NOT NULL,
    Name nvarchar(100) NOT NULL,
    HexCode char(7) NULL,
    SortOrder int NOT NULL CONSTRAINT DF_VehicleColours_Sort DEFAULT 0,
    CONSTRAINT FK_VehicleColours_Vehicles FOREIGN KEY(VehicleId) REFERENCES dbo.Vehicles(Id) ON DELETE CASCADE
);
IF OBJECT_ID('dbo.VariantColours','U') IS NULL
CREATE TABLE dbo.VariantColours (
    VariantId uniqueidentifier NOT NULL,
    ColourId uniqueidentifier NOT NULL,
    CONSTRAINT PK_VariantColours PRIMARY KEY(VariantId, ColourId),
    CONSTRAINT FK_VariantColours_Variants FOREIGN KEY(VariantId) REFERENCES dbo.VehicleVariants(Id) ON DELETE CASCADE,
    CONSTRAINT FK_VariantColours_Colours FOREIGN KEY(ColourId) REFERENCES dbo.VehicleColours(Id) ON DELETE CASCADE
);

IF OBJECT_ID('dbo.VehicleReviews','U') IS NULL
CREATE TABLE dbo.VehicleReviews (
    Id uniqueidentifier NOT NULL CONSTRAINT PK_VehicleReviews PRIMARY KEY,
    VehicleId uniqueidentifier NULL,
    VariantId uniqueidentifier NULL,
    Author nvarchar(160) NOT NULL,
    Rating tinyint NOT NULL,
    Title nvarchar(200) NOT NULL,
    Body nvarchar(max) NOT NULL,
    Status nvarchar(40) NOT NULL CONSTRAINT DF_VehicleReviews_Status DEFAULT N'Pending',
    ExtraData nvarchar(max) NOT NULL CONSTRAINT DF_VehicleReviews_Extra DEFAULT N'{}',
    LegacyEntityRecordId uniqueidentifier NULL,
    CreatedDate datetime2 NOT NULL CONSTRAINT DF_VehicleReviews_Created DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_VehicleReviews_Vehicles FOREIGN KEY(VehicleId) REFERENCES dbo.Vehicles(Id),
    CONSTRAINT FK_VehicleReviews_Variants FOREIGN KEY(VariantId) REFERENCES dbo.VehicleVariants(Id),
    CONSTRAINT CK_VehicleReviews_Rating CHECK(Rating BETWEEN 1 AND 5),
    CONSTRAINT CK_VehicleReviews_Extra CHECK(ISJSON(ExtraData)=1)
);
IF OBJECT_ID('dbo.Contacts','U') IS NULL
CREATE TABLE dbo.Contacts (
    Id uniqueidentifier NOT NULL CONSTRAINT PK_Contacts PRIMARY KEY,
    Name nvarchar(160) NULL,
    Email nvarchar(320) NULL,
    Phone nvarchar(30) NULL,
    Subject nvarchar(200) NULL,
    Message nvarchar(max) NULL,
    Status nvarchar(40) NOT NULL CONSTRAINT DF_Contacts_Status DEFAULT N'New',
    ExtraData nvarchar(max) NOT NULL CONSTRAINT DF_Contacts_Extra DEFAULT N'{}',
    CreatedDate datetime2 NOT NULL CONSTRAINT DF_Contacts_Created DEFAULT SYSUTCDATETIME(),
    CONSTRAINT CK_Contacts_Extra CHECK(ISJSON(ExtraData)=1)
);
IF OBJECT_ID('dbo.NewsArticles','U') IS NULL
CREATE TABLE dbo.NewsArticles (
    Id uniqueidentifier NOT NULL CONSTRAINT PK_NewsArticles PRIMARY KEY,
    Title nvarchar(300) NOT NULL,
    Slug nvarchar(320) NULL,
    Summary nvarchar(1000) NULL,
    Content nvarchar(max) NULL,
    CoverImageUrl nvarchar(1200) NULL,
    Status nvarchar(40) NULL,
    ExtraData nvarchar(max) NOT NULL CONSTRAINT DF_News_Extra DEFAULT N'{}',
    LegacyEntityRecordId uniqueidentifier NULL,
    CreatedDate datetime2 NOT NULL CONSTRAINT DF_News_Created DEFAULT SYSUTCDATETIME(),
    UpdatedDate datetime2 NOT NULL CONSTRAINT DF_News_Updated DEFAULT SYSUTCDATETIME(),
    CONSTRAINT CK_News_Extra CHECK(ISJSON(ExtraData)=1)
);
IF OBJECT_ID('dbo.VehicleVisits','U') IS NULL
CREATE TABLE dbo.VehicleVisits (
    Id uniqueidentifier NOT NULL CONSTRAINT PK_VehicleVisits PRIMARY KEY,
    VehicleId uniqueidentifier NULL,
    VisitorKey nvarchar(200) NULL,
    VisitedAt datetime2 NOT NULL CONSTRAINT DF_VehicleVisits_At DEFAULT SYSUTCDATETIME(),
    ExtraData nvarchar(max) NOT NULL CONSTRAINT DF_VehicleVisits_Extra DEFAULT N'{}',
    CONSTRAINT FK_VehicleVisits_Vehicles FOREIGN KEY(VehicleId) REFERENCES dbo.Vehicles(Id),
    CONSTRAINT CK_VehicleVisits_Extra CHECK(ISJSON(ExtraData)=1)
);

COMMIT TRANSACTION;
