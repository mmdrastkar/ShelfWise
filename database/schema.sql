CREATE TABLE [AspNetRoles] (
    [Id] int NOT NULL IDENTITY,
    [Name] nvarchar(256) NULL,
    [NormalizedName] nvarchar(256) NULL,
    [ConcurrencyStamp] nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetRoles] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [AspNetUsers] (
    [Id] int NOT NULL IDENTITY,
    [Name] nvarchar(80) NOT NULL,
    [Archived] bit NOT NULL,
    [UserName] nvarchar(256) NULL,
    [NormalizedUserName] nvarchar(256) NULL,
    [Email] nvarchar(256) NULL,
    [NormalizedEmail] nvarchar(256) NULL,
    [EmailConfirmed] bit NOT NULL,
    [PasswordHash] nvarchar(max) NULL,
    [SecurityStamp] nvarchar(max) NULL,
    [ConcurrencyStamp] nvarchar(max) NULL,
    [PhoneNumber] nvarchar(max) NULL,
    [PhoneNumberConfirmed] bit NOT NULL,
    [TwoFactorEnabled] bit NOT NULL,
    [LockoutEnd] datetimeoffset NULL,
    [LockoutEnabled] bit NOT NULL,
    [AccessFailedCount] int NOT NULL,
    CONSTRAINT [PK_AspNetUsers] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [Author] (
    [Id] int NOT NULL IDENTITY,
    [Name] nvarchar(140) NOT NULL,
    CONSTRAINT [PK_Author] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [Category] (
    [Id] int NOT NULL IDENTITY,
    [Name] nvarchar(140) NOT NULL,
    CONSTRAINT [PK_Category] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [Publisher] (
    [Id] int NOT NULL IDENTITY,
    [Name] nvarchar(140) NOT NULL,
    CONSTRAINT [PK_Publisher] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [AspNetRoleClaims] (
    [Id] int NOT NULL IDENTITY,
    [RoleId] int NOT NULL,
    [ClaimType] nvarchar(max) NULL,
    [ClaimValue] nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetRoleClaims] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_AspNetRoleClaims_AspNetRoles_RoleId] FOREIGN KEY ([RoleId]) REFERENCES [AspNetRoles] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [AspNetUserClaims] (
    [Id] int NOT NULL IDENTITY,
    [UserId] int NOT NULL,
    [ClaimType] nvarchar(max) NULL,
    [ClaimValue] nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetUserClaims] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_AspNetUserClaims_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [AspNetUserLogins] (
    [LoginProvider] nvarchar(450) NOT NULL,
    [ProviderKey] nvarchar(450) NOT NULL,
    [ProviderDisplayName] nvarchar(max) NULL,
    [UserId] int NOT NULL,
    CONSTRAINT [PK_AspNetUserLogins] PRIMARY KEY ([LoginProvider], [ProviderKey]),
    CONSTRAINT [FK_AspNetUserLogins_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [AspNetUserRoles] (
    [UserId] int NOT NULL,
    [RoleId] int NOT NULL,
    CONSTRAINT [PK_AspNetUserRoles] PRIMARY KEY ([UserId], [RoleId]),
    CONSTRAINT [FK_AspNetUserRoles_AspNetRoles_RoleId] FOREIGN KEY ([RoleId]) REFERENCES [AspNetRoles] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_AspNetUserRoles_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [AspNetUserTokens] (
    [UserId] int NOT NULL,
    [LoginProvider] nvarchar(450) NOT NULL,
    [Name] nvarchar(450) NOT NULL,
    [Value] nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetUserTokens] PRIMARY KEY ([UserId], [LoginProvider], [Name]),
    CONSTRAINT [FK_AspNetUserTokens_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Audits] (
    [Id] int NOT NULL IDENTITY,
    [At] datetime2 NOT NULL,
    [Action] nvarchar(max) NOT NULL,
    [Target] int NOT NULL,
    [ReaderId] int NOT NULL,
    CONSTRAINT [PK_Audits] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Audits_AspNetUsers_ReaderId] FOREIGN KEY ([ReaderId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Notices] (
    [Id] int NOT NULL IDENTITY,
    [Text] nvarchar(max) NOT NULL,
    [Persian] nvarchar(max) NOT NULL,
    [Seen] bit NOT NULL,
    [ReaderId] int NOT NULL,
    CONSTRAINT [PK_Notices] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Notices_AspNetUsers_ReaderId] FOREIGN KEY ([ReaderId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Books] (
    [Id] int NOT NULL IDENTITY,
    [Title] nvarchar(160) NOT NULL,
    [Isbn] nvarchar(13) NOT NULL,
    [Cover] nvarchar(500) NOT NULL,
    [PublisherId] int NOT NULL,
    [Archived] bit NOT NULL,
    CONSTRAINT [PK_Books] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Books_Publisher_PublisherId] FOREIGN KEY ([PublisherId]) REFERENCES [Publisher] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [BookAuthors] (
    [AuthorsId] int NOT NULL,
    [BookId] int NOT NULL,
    CONSTRAINT [PK_BookAuthors] PRIMARY KEY ([AuthorsId], [BookId]),
    CONSTRAINT [FK_BookAuthors_Author_AuthorsId] FOREIGN KEY ([AuthorsId]) REFERENCES [Author] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_BookAuthors_Books_BookId] FOREIGN KEY ([BookId]) REFERENCES [Books] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [BookCategories] (
    [BookId] int NOT NULL,
    [CategoriesId] int NOT NULL,
    CONSTRAINT [PK_BookCategories] PRIMARY KEY ([BookId], [CategoriesId]),
    CONSTRAINT [FK_BookCategories_Books_BookId] FOREIGN KEY ([BookId]) REFERENCES [Books] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_BookCategories_Category_CategoriesId] FOREIGN KEY ([CategoriesId]) REFERENCES [Category] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Copies] (
    [Id] int NOT NULL IDENTITY,
    [BookId] int NOT NULL,
    CONSTRAINT [PK_Copies] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Copies_Books_BookId] FOREIGN KEY ([BookId]) REFERENCES [Books] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Reservations] (
    [Id] int NOT NULL IDENTITY,
    [BookId] int NOT NULL,
    [Created] datetime2 NOT NULL,
    [Closed] bit NOT NULL,
    [ReaderId] int NOT NULL,
    CONSTRAINT [PK_Reservations] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Reservations_AspNetUsers_ReaderId] FOREIGN KEY ([ReaderId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_Reservations_Books_BookId] FOREIGN KEY ([BookId]) REFERENCES [Books] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Reviews] (
    [Id] int NOT NULL IDENTITY,
    [BookId] int NOT NULL,
    [Stars] int NOT NULL,
    [Comment] nvarchar(500) NOT NULL,
    [ReaderId] int NOT NULL,
    CONSTRAINT [PK_Reviews] PRIMARY KEY ([Id]),
    CONSTRAINT [CK_Stars] CHECK ([Stars] BETWEEN 1 AND 5),
    CONSTRAINT [FK_Reviews_AspNetUsers_ReaderId] FOREIGN KEY ([ReaderId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_Reviews_Books_BookId] FOREIGN KEY ([BookId]) REFERENCES [Books] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Loans] (
    [Id] int NOT NULL IDENTITY,
    [CopyId] int NOT NULL,
    [Borrowed] date NOT NULL,
    [Due] date NOT NULL,
    [Returned] date NULL,
    [Renewed] bit NOT NULL,
    [ReaderId] int NOT NULL,
    CONSTRAINT [PK_Loans] PRIMARY KEY ([Id]),
    CONSTRAINT [CK_Dates] CHECK ([Due]>=[Borrowed] AND ([Returned] IS NULL OR [Returned]>=[Borrowed])),
    CONSTRAINT [FK_Loans_AspNetUsers_ReaderId] FOREIGN KEY ([ReaderId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_Loans_Copies_CopyId] FOREIGN KEY ([CopyId]) REFERENCES [Copies] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Fine] (
    [LoanId] int NOT NULL,
    [Cents] int NOT NULL,
    [Paid] bit NOT NULL,
    CONSTRAINT [PK_Fine] PRIMARY KEY ([LoanId]),
    CONSTRAINT [FK_Fine_Loans_LoanId] FOREIGN KEY ([LoanId]) REFERENCES [Loans] ([Id]) ON DELETE CASCADE
);
GO


CREATE INDEX [IX_AspNetRoleClaims_RoleId] ON [AspNetRoleClaims] ([RoleId]);
GO


CREATE UNIQUE INDEX [RoleNameIndex] ON [AspNetRoles] ([NormalizedName]) WHERE [NormalizedName] IS NOT NULL;
GO


CREATE INDEX [IX_AspNetUserClaims_UserId] ON [AspNetUserClaims] ([UserId]);
GO


CREATE INDEX [IX_AspNetUserLogins_UserId] ON [AspNetUserLogins] ([UserId]);
GO


CREATE INDEX [IX_AspNetUserRoles_RoleId] ON [AspNetUserRoles] ([RoleId]);
GO


CREATE UNIQUE INDEX [IX_AspNetUserRoles_UserId] ON [AspNetUserRoles] ([UserId]);
GO


CREATE INDEX [EmailIndex] ON [AspNetUsers] ([NormalizedEmail]);
GO


CREATE UNIQUE INDEX [UserNameIndex] ON [AspNetUsers] ([NormalizedUserName]) WHERE [NormalizedUserName] IS NOT NULL;
GO


CREATE INDEX [IX_Audits_ReaderId] ON [Audits] ([ReaderId]);
GO


CREATE UNIQUE INDEX [IX_Author_Name] ON [Author] ([Name]);
GO


CREATE INDEX [IX_BookAuthors_BookId] ON [BookAuthors] ([BookId]);
GO


CREATE INDEX [IX_BookCategories_CategoriesId] ON [BookCategories] ([CategoriesId]);
GO


CREATE UNIQUE INDEX [IX_Books_Isbn] ON [Books] ([Isbn]) WHERE [Archived]=0;
GO


CREATE INDEX [IX_Books_PublisherId] ON [Books] ([PublisherId]);
GO


CREATE UNIQUE INDEX [IX_Category_Name] ON [Category] ([Name]);
GO


CREATE INDEX [IX_Copies_BookId] ON [Copies] ([BookId]);
GO


CREATE UNIQUE INDEX [IX_Loans_CopyId] ON [Loans] ([CopyId]) WHERE [Returned] IS NULL;
GO


CREATE INDEX [IX_Loans_ReaderId] ON [Loans] ([ReaderId]);
GO


CREATE INDEX [IX_Notices_ReaderId] ON [Notices] ([ReaderId]);
GO


CREATE UNIQUE INDEX [IX_Publisher_Name] ON [Publisher] ([Name]);
GO


CREATE UNIQUE INDEX [IX_Reservations_BookId_ReaderId] ON [Reservations] ([BookId], [ReaderId]) WHERE [Closed]=0;
GO


CREATE INDEX [IX_Reservations_ReaderId] ON [Reservations] ([ReaderId]);
GO


CREATE UNIQUE INDEX [IX_Reviews_BookId_ReaderId] ON [Reviews] ([BookId], [ReaderId]);
GO


CREATE INDEX [IX_Reviews_ReaderId] ON [Reviews] ([ReaderId]);
GO
