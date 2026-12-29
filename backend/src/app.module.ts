import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './config/database/prisma.module';
import { UsersModule } from './modules/users/users.module';
import { LanguagesModule } from './modules/languages/languages.module';
import { PartsOfSpeechModule } from './modules/parts-of-speech/parts-of-speech.module';
import { PropertyCategoriesModule } from './modules/property-categories/property-categories.module';
import { PropertiesModule } from './modules/properties/properties.module';
import { DictionariesModule } from './modules/dictionaries/dictionaries.module';
import { WordsModule } from './modules/words/words.module';
import { MeaningsModule } from './modules/meanings/meanings.module';
import { ExamplesModule } from './modules/examples/examples.module';
import { PronunciationCategoriesModule } from './modules/pronunciation-categories/pronunciation-categories.module';
import { PronunciationsModule } from './modules/pronunciations/pronunciations.module';
import { AuthModule } from './modules/auth/auth.module';
import { RolePermissionsModule } from './modules/role-permissions/role-permissions.module';
import { TranslationsModule } from './modules/translations/translations.module';
import { WordListsModule } from './modules/word-lists/word-lists.module';
import { WordListItemsModule } from './modules/word-list-items/word-list-items.module';
import { WordListCategoriesModule } from './modules/word-list-categories/word-list-categories.module';

import { NotebookModule } from './modules/notebook/notebook.module';
import { MeaningRelationsModule } from './modules/meaning-relations/meaning-relations.module';
import { CollocationsModule } from './modules/collocations/collocations.module';
import { WordFormsModule } from './modules/word-forms/word-forms.module';
import { MeaningPropertiesModule } from './modules/meaning-properties/meaning-properties.module';
import { ProgressModule } from './modules/progress/progress';
import { MultiplayerModule } from './modules/multiplayer/multiplayer.module';
import { AdminModule } from './modules/admin/admin.module';
import { ReadingModule } from './modules/reading/reading.module';
import { WritingPracticeModule } from './modules/writing-practice/writing-practice.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    LanguagesModule,
    PartsOfSpeechModule,
    PropertyCategoriesModule,
    PropertiesModule,
    DictionariesModule,
    WordsModule,
    MeaningsModule,
    ExamplesModule,
    PronunciationCategoriesModule,
    PronunciationsModule,
    RolePermissionsModule,
    TranslationsModule,
    WordListsModule,
    WordListItemsModule,
    WordListCategoriesModule,
    NotebookModule,
    ProgressModule,
    MeaningRelationsModule,
    CollocationsModule,
    WordFormsModule,
    MeaningPropertiesModule,
    MultiplayerModule,
    AdminModule,
    ReadingModule,
    WritingPracticeModule,
  ],
})
export class AppModule { }
