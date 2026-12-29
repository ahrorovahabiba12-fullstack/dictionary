import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';

const RESOURCE_CONFIG: Record<string, { table: string; searchable: string[]; sortable: string[]; filters: string[] }> = {
  languages: { table: 'Languages', searchable: ['title', 'native_title', 'short_code'], sortable: ['id', 'title', 'short_code'], filters: ['is_rtl'] },
  'parts-of-speech': { table: 'Parts_of_speech', searchable: ['title', 'short_title', 'description'], sortable: ['id', 'title', 'position'], filters: ['language_id'] },
  'property-categories': { table: 'Property_categories', searchable: ['title', 'description'], sortable: ['id', 'title', 'position'], filters: ['language_id', 'is_mutually_exclusive'] },
  properties: { table: 'Properties', searchable: ['value', 'description'], sortable: ['id', 'value', 'position'], filters: ['category_id'] },
  dictionaries: { table: 'Dictionaries', searchable: ['title', 'description'], sortable: ['id', 'title', 'word_count'], filters: ['source_language_id', 'target_language_id', 'is_active'] },
  words: { table: 'Words', searchable: ['value', 'normalized_value'], sortable: ['id', 'value', 'normalized_value'], filters: ['dictionary_id', 'part_of_speech_id'] },
  meanings: { table: 'Meanings', searchable: ['value', 'short_value', 'notes'], sortable: ['id', 'position', 'cefr_level'], filters: ['word_id', 'cefr_level'] },
  examples: { table: 'Examples', searchable: ['value', 'usage'], sortable: ['id', 'value'], filters: ['meaning_id'] },
  'pronunciation-categories': { table: 'Pronunciation_categories', searchable: ['title', 'description'], sortable: ['id', 'title', 'position'], filters: ['language_id'] },
  pronunciations: { table: 'Pronunciations', searchable: ['value', 'audio'], sortable: ['id', 'value'], filters: ['word_id', 'category_id'] },
  translations: { table: 'Translations', searchable: ['value', 'normalized_value', 'notes'], sortable: ['id', 'value', 'position'], filters: ['dictionary_id', 'word_id', 'meaning_id'] },
  users: { table: 'Users', searchable: ['username', 'first_name', 'last_name', 'phone_number'], sortable: ['id', 'username', 'first_name', 'last_name', 'created_at', 'last_login'], filters: ['is_active'] },
};

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async dashboard() {
    const [users, activeUsers, words, dictionaries, languages, meanings, translations, examples, registrations, registrationGroups] = await Promise.all([
      this.prisma.users.count({ where: { deleted_at: null } }),
      this.prisma.users.count({ where: { deleted_at: null, is_active: true } }),
      this.prisma.words.count(), this.prisma.dictionaries.count(), this.prisma.languages.count(),
      this.prisma.meanings.count(), this.prisma.translations.count(), this.prisma.examples.count(),
      this.prisma.users.findMany({ where: { deleted_at: null }, orderBy: { created_at: 'desc' }, take: 7, select: { id: true, username: true, first_name: true, last_name: true, created_at: true } }),
      this.prisma.$queryRaw<Array<{ day: string; total: bigint }>>`SELECT to_char(days.day, 'YYYY-MM-DD') AS day, COUNT(users.id)::bigint AS total FROM generate_series(CURRENT_DATE - INTERVAL '13 days', CURRENT_DATE, INTERVAL '1 day') AS days(day) LEFT JOIN "Users" AS users ON users."created_at" >= days.day AND users."created_at" < days.day + INTERVAL '1 day' AND users."deleted_at" IS NULL GROUP BY days.day ORDER BY days.day ASC`,
    ]);
    const dictionaryBreakdown = await this.prisma.dictionaries.findMany({
      select: { id: true, title: true, word_count: true, source_language: { select: { title: true } }, target_language: { select: { title: true } } },
      orderBy: { word_count: 'desc' }, take: 8,
    });
    return { data: { users: { total: users, active: activeUsers, blocked: users - activeUsers }, content: { words, dictionaries, languages, meanings, translations, examples }, recentRegistrations: registrations, registrationsByDay: registrationGroups.map(row => ({ day: row.day, total: Number(row.total) })), dictionaryBreakdown } };
  }

  async search(q: string) {
    const query = q.trim().slice(0, 100);
    if (query.length < 2) return { data: [] };
    const [users, words, dictionaries, languages, roles, meanings, translations, examples, permissions, partsOfSpeech, propertyCategories, properties, pronunciationCategories, pronunciations] = await Promise.all([
      this.prisma.users.findMany({ where: { deleted_at: null, OR: [{ username: { contains: query, mode: 'insensitive' } }, { first_name: { contains: query, mode: 'insensitive' } }, { last_name: { contains: query, mode: 'insensitive' } }] }, take: 5, select: { id: true, username: true, first_name: true, last_name: true } }),
      this.prisma.words.findMany({ where: { OR: [{ value: { contains: query, mode: 'insensitive' } }, { normalized_value: { contains: query, mode: 'insensitive' } }] }, take: 5, select: { id: true, value: true, dictionary: { select: { title: true } } } }),
      this.prisma.dictionaries.findMany({ where: { title: { contains: query, mode: 'insensitive' } }, take: 5, select: { id: true, title: true } }),
      this.prisma.languages.findMany({ where: { OR: [{ title: { contains: query, mode: 'insensitive' } }, { native_title: { contains: query, mode: 'insensitive' } }, { short_code: { contains: query, mode: 'insensitive' } }] }, take: 5, select: { id: true, title: true, short_code: true } }),
      this.prisma.roles.findMany({ where: { title: { contains: query, mode: 'insensitive' } }, take: 5, select: { id: true, title: true } }),
      this.prisma.meanings.findMany({ where: { value: { contains: query, mode: 'insensitive' } }, take: 5, select: { id: true, value: true, word: { select: { value: true } } } }),
      this.prisma.translations.findMany({ where: { OR: [{ value: { contains: query, mode: 'insensitive' } }, { normalized_value: { contains: query, mode: 'insensitive' } }] }, take: 5, select: { id: true, value: true, word: { select: { value: true } } } }),
      this.prisma.examples.findMany({ where: { OR: [{ value: { contains: query, mode: 'insensitive' } }, { usage: { contains: query, mode: 'insensitive' } }] }, take: 5, select: { id: true, value: true } }),
      this.prisma.permissions.findMany({ where: { OR: [{ resource: { contains: query, mode: 'insensitive' } }, { action: { contains: query, mode: 'insensitive' } }] }, take: 5, select: { id: true, resource: true, action: true } }),
      this.prisma.parts_of_speech.findMany({ where: { OR: [{ title: { contains: query, mode: 'insensitive' } }, { short_title: { contains: query, mode: 'insensitive' } }] }, take: 5, select: { id: true, title: true } }),
      this.prisma.property_categories.findMany({ where: { title: { contains: query, mode: 'insensitive' } }, take: 5, select: { id: true, title: true } }),
      this.prisma.properties.findMany({ where: { value: { contains: query, mode: 'insensitive' } }, take: 5, select: { id: true, value: true } }),
      this.prisma.pronunciation_categories.findMany({ where: { title: { contains: query, mode: 'insensitive' } }, take: 5, select: { id: true, title: true } }),
      this.prisma.pronunciations.findMany({ where: { value: { contains: query, mode: 'insensitive' } }, take: 5, select: { id: true, value: true, word: { select: { value: true } } } }),
    ]);
    return { data: [
      ...users.map(x => ({ type: 'User', id: x.id, title: `${x.first_name} ${x.last_name}`, subtitle: `@${x.username}`, path: '/admin?section=users' })),
      ...words.map(x => ({ type: 'Word', id: x.id, title: x.value, subtitle: x.dictionary.title, path: `/admin/words/${x.id}` })),
      ...dictionaries.map(x => ({ type: 'Dictionary', id: x.id, title: x.title, subtitle: 'Dictionary', path: '/admin?section=dictionaries' })),
      ...languages.map(x => ({ type: 'Language', id: x.id, title: x.title, subtitle: x.short_code, path: '/admin?section=languages' })),
      ...roles.map(x => ({ type: 'Role', id: x.id, title: x.title, subtitle: 'Role', path: '/admin?section=roles' })),
      ...meanings.map(x => ({ type: 'Meaning', id: x.id, title: x.value.slice(0, 90), subtitle: x.word.value, path: '/admin?section=meanings' })),
      ...translations.map(x => ({ type: 'Translation', id: x.id, title: x.value, subtitle: x.word.value, path: '/admin?section=translations' })),
      ...examples.map(x => ({ type: 'Example', id: x.id, title: x.value.slice(0, 90), subtitle: 'Example sentence', path: '/admin?section=examples' })),
      ...permissions.map(x => ({ type: 'Permission', id: x.id, title: `${x.resource}.${x.action}`, subtitle: 'Permission', path: '/admin?section=roles' })),
      ...partsOfSpeech.map(x => ({ type: 'Part of speech', id: x.id, title: x.title, subtitle: 'Part of speech', path: '/admin?section=parts-of-speech' })),
      ...propertyCategories.map(x => ({ type: 'Property category', id: x.id, title: x.title, subtitle: 'Property category', path: '/admin?section=property-categories' })),
      ...properties.map(x => ({ type: 'Property', id: x.id, title: x.value, subtitle: 'Property', path: '/admin?section=properties' })),
      ...pronunciationCategories.map(x => ({ type: 'Pronunciation category', id: x.id, title: x.title, subtitle: 'Pronunciation category', path: '/admin?section=pronunciation-categories' })),
      ...pronunciations.map(x => ({ type: 'Pronunciation', id: x.id, title: x.value, subtitle: x.word.value, path: '/admin?section=pronunciations' })),
    ].slice(0, 35) };
  }

  async listResource(resource: string, query: Record<string, string | undefined>) {
    const config = RESOURCE_CONFIG[resource];
    if (!config) throw new BadRequestException('Unsupported admin resource');
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const search = (query.search || '').trim().slice(0, 100);
    const sortBy = query.sortBy && config.sortable.includes(query.sortBy) ? query.sortBy : 'id';
    const sortOrder = query.sortOrder === 'desc' ? 'DESC' : 'ASC';
    const clauses: string[] = [];
    const values: unknown[] = [];
    if (resource === 'users') clauses.push('"deleted_at" IS NULL');
    if (search) {
      values.push(`%${search}%`);
      const n = values.length;
      clauses.push(`(${config.searchable.map(field => `CAST("${field}" AS TEXT) ILIKE $${n}`).join(' OR ')})`);
    }
    for (const field of config.filters) {
      const raw = query[field];
      if (raw !== undefined && raw !== '') {
        values.push(field.endsWith('_id') ? Number(raw) : raw === 'true' ? true : raw === 'false' ? false : raw);
        const column = resource === 'properties' && field === 'category_id' ? 'categoryId' : field;
        clauses.push(`"${column}" = $${values.length}`);
      }
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const countRows = await this.prisma.$queryRawUnsafe<Array<{ total: bigint }>>(`SELECT COUNT(*)::bigint AS total FROM "${config.table}" ${where}`, ...values);
    const total = Number(countRows[0]?.total || 0);
    const offset = (page - 1) * limit;
    const projection = resource === 'users'
      ? '"id", "username", "first_name", "last_name", "profile_image", "gender", "birth_date", "phone_number", "is_active", "created_at", "updated_at", "last_login", "deleted_at"'
      : resource === 'properties' ? '*, "categoryId" AS "category_id"' : '*';
    const rows = await this.prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(`SELECT ${projection} FROM "${config.table}" ${where} ORDER BY "${sortBy}" ${sortOrder} LIMIT ${limit} OFFSET ${offset}`, ...values);
    return { data: rows, meta: { total, page, limit, totalPages: Math.ceil(total / limit), hasNextPage: page * limit < total, hasPreviousPage: page > 1 } };
  }
}
