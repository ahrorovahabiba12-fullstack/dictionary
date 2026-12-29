import { SearchWordsDto } from './search-words.dto';
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { CreateWordDto } from './dto/create-word.dto';
import { UpdateWordDto } from './dto/update-word.dto';
import { PrismaService } from '../../config/database/prisma.service';
import { successRes } from '../../common/helper/success-response';

@Injectable()
export class WordsService {
  constructor(private readonly prisma: PrismaService) { }

  async create(createWordDto: CreateWordDto) {
    const word = await this.prisma.words.create({
      data: {
        dictionary_id: createWordDto.dictionary_id,
        part_of_speech_id: createWordDto.part_of_speech_id,
        value: createWordDto.value,
        normalized_value: createWordDto.value.trim().toLowerCase(),
      },
    });

    return successRes(word, 201);
  }

  async importMany(rows: Array<Record<string, unknown>>) {
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new BadRequestException('Import uchun kamida bitta qator kerak.');
    }
    if (rows.length > 500) {
      throw new BadRequestException("Bir martada ko'pi bilan 500 qator import qilish mumkin.");
    }

    const normalizedRows = rows.map((row, index) => {
      const value = String(row.word ?? '').trim();
      const dictionaryId = Number(row.dictionary_id);
      const partOfSpeechId = Number(row.part_of_speech_id);
      if (!value || !Number.isInteger(dictionaryId) || dictionaryId < 1 || !Number.isInteger(partOfSpeechId) || partOfSpeechId < 1) {
        throw new BadRequestException(`${index + 2}-qator: word, dictionary_id va part_of_speech_id toʻgʻrisida maʼlumot kiriting.`);
      }
      const level = row.cefr_level ? String(row.cefr_level).toLowerCase() : undefined;
      if (level && !['a1', 'a2', 'b1', 'b2', 'c1', 'c2'].includes(level)) {
        throw new BadRequestException(`${index + 2}-qator: cefr_level a1, a2, b1, b2, c1 yoki c2 boʻlishi kerak.`);
      }
      return {
        value,
        normalized: value.toLowerCase(),
        dictionaryId,
        partOfSpeechId,
        meaning: String(row.meaning ?? '').trim(),
        shortValue: String(row.short_value ?? '').trim(),
        level,
        translation: String(row.translation ?? '').trim(),
        example: String(row.example ?? '').trim(),
        exampleUsage: String(row.example_usage ?? '').trim(),
      };
    });

    const dictionaryIds = [...new Set(normalizedRows.map((r) => r.dictionaryId))];
    const posIds = [...new Set(normalizedRows.map((r) => r.partOfSpeechId))];
    const [dictionaries, parts] = await Promise.all([
      this.prisma.dictionaries.findMany({ where: { id: { in: dictionaryIds } }, select: { id: true } }),
      this.prisma.parts_of_speech.findMany({ where: { id: { in: posIds } }, select: { id: true } }),
    ]);
    const validDictionaries = new Set(dictionaries.map((d) => d.id));
    const validParts = new Set(parts.map((p) => p.id));
    const invalid = normalizedRows.findIndex((r) => !validDictionaries.has(r.dictionaryId) || !validParts.has(r.partOfSpeechId));
    if (invalid >= 0) throw new BadRequestException(`${invalid + 2}-qator: dictionary_id yoki part_of_speech_id bazada topilmadi.`);

    const result = await this.prisma.$transaction(async (tx) => {
      let createdWords = 0;
      let reusedWords = 0;
      let createdMeanings = 0;
      let createdTranslations = 0;
      let createdExamples = 0;

      for (const row of normalizedRows) {
        let word = await tx.words.findFirst({
          where: { dictionary_id: row.dictionaryId, normalized_value: row.normalized },
        });
        if (!word) {
          word = await tx.words.create({
            data: {
              dictionary_id: row.dictionaryId,
              part_of_speech_id: row.partOfSpeechId,
              value: row.value,
              normalized_value: row.normalized,
            },
          });
          createdWords++;
        } else {
          reusedWords++;
        }

        if (!row.meaning) continue;
        const meaning = await tx.meanings.create({
          data: {
            word_id: word.id,
            value: row.meaning,
            normalized_value: row.meaning.toLowerCase(),
            ...(row.shortValue ? { short_value: row.shortValue } : {}),
            ...(row.level ? { cefr_level: row.level as any } : {}),
          },
        });
        createdMeanings++;

        if (row.translation) {
          await tx.translations.create({
            data: {
              dictionary_id: row.dictionaryId,
              word_id: word.id,
              meaning_id: meaning.id,
              value: row.translation,
              normalized_value: row.translation.toLowerCase(),
            },
          });
          createdTranslations++;
        }
        if (row.example) {
          await tx.examples.create({
            data: {
              meaning_id: meaning.id,
              value: row.example,
              usage: row.exampleUsage,
            },
          });
          createdExamples++;
        }
      }
      return { rows: normalizedRows.length, createdWords, reusedWords, createdMeanings, createdTranslations, createdExamples };
    });

    return successRes(result, 201);
  }

  async search(
    {
      q = '',
      level,
      pos,
      reverse,
      dictionary,
      page = 1,
      sort = 'alphabetical',
    }: SearchWordsDto,
    userId: number,
  ) {
    const term = q.trim().toLowerCase();

    const baseWhere = {
      ...(dictionary ? { dictionary_id: dictionary } : {}),
      ...(level
        ? { meanings: { some: { cefr_level: level } } }
        : {}),
      ...(pos
        ? {
          part_of_speech: {
            title: {
              equals: pos,
              mode: 'insensitive' as const,
            },
          },
        }
        : {}),
    };

    const apostropheVariants = [
      ...new Set(
        ["'", '‘', '’', 'ʻ', 'ʼ', '`', '´'].map((mark) =>
          term.replace(
            /[\u0027\u2018\u2019\u02BB\u02BC\u0060\u00B4]/g,
            mark,
          ),
        ),
      ),
    ];

    const translationPrefixFilter = {
      OR: apostropheVariants.map((value) => ({
        normalized_value: { startsWith: value },
      })),
    };

    const prefixWhere = {
      ...baseWhere,
      ...(term
        ? reverse
          ? {
            OR: [
              {
                translations: {
                  some: translationPrefixFilter,
                },
              },
              {
                meanings: {
                  some: {
                    translations: {
                      some: translationPrefixFilter,
                    },
                  },
                },
              },
            ],
          }
          : {
            OR: apostropheVariants.map((value) => ({
              normalized_value: { startsWith: value },
            })),
          }
        : {}),
    };

    const include = {
      part_of_speech: true,
      dictionary: true,
      pronunciations: {
        orderBy: { id: 'asc' as const },
        take: 1,
      },
      translations: {
        orderBy: { position: 'asc' as const },
      },
      meanings: {
        orderBy: { position: 'asc' as const },
        include: {
          translations: {
            orderBy: { position: 'asc' as const },
          },
        },
      },
      userWordProgresses: {
        where: { user_id: userId },
        select: { status: true },
      },
    };

    const orderBy =
      sort === 'newest'
        ? [{ id: 'desc' as const }]
        : sort === 'oldest'
          ? [{ id: 'asc' as const }]
          : sort === 'reverse'
            ? [
              { normalized_value: 'desc' as const },
              { id: 'desc' as const },
            ]
            : [
              { normalized_value: 'asc' as const },
              { id: 'asc' as const },
            ];

    // Bo‘sh qidiruv yoki qisqa so‘zlarda avvalgi qidiruv ishlaydi.
    if (!term || term.length < 3) {
      const words = await this.prisma.words.findMany({
        where: prefixWhere,
        include,
        orderBy,
        skip: (page - 1) * 20,
        take: 20,
      });

      return successRes(words);
    }

    // Avval odatiy prefix qidiruvini tekshiramiz.
    const prefixCount = await this.prisma.words.count({
      where: prefixWhere,
    });

    if (prefixCount > 0) {
      const words = await this.prisma.words.findMany({
        where: prefixWhere,
        include,
        orderBy,
        skip: (page - 1) * 20,
        take: 20,
      });

      return successRes(words);
    }

    // Fuzzy qidiruv: typo bo‘lsa pg_trgm orqali mos so‘zlarni topamiz.
    const secondaryOrder =
      sort === 'newest'
        ? 'id DESC'
        : sort === 'oldest'
          ? 'id ASC'
          : sort === 'reverse'
            ? 'normalized_value DESC, id DESC'
            : 'normalized_value ASC, id ASC';

    const candidates = reverse
      ? await this.prisma.$queryRawUnsafe<
        Array<{ id: number; normalized_value: string; score: number }>
      >(
        `
          SELECT
            t.word_id AS id,
            w.normalized_value,
            MAX(similarity(t.normalized_value, $1)) AS score
          FROM "Translations" t
          INNER JOIN "Words" w ON w.id = t.word_id
          WHERE t.normalized_value % $1
          GROUP BY t.word_id, w.normalized_value
          ORDER BY score DESC, ${secondaryOrder}
        `,
        term,
      )
      : await this.prisma.$queryRawUnsafe<
        Array<{ id: number; normalized_value: string; score: number }>
      >(
        `
          SELECT
            id,
            normalized_value,
            similarity(normalized_value, $1) AS score
          FROM "Words"
          WHERE normalized_value % $1
          ORDER BY score DESC, ${secondaryOrder}
        `,
        term,
      );

    if (candidates.length === 0) {
      return successRes([]);
    }

    // Dictionary, CEFR va Part of Speech filtrlarini Prisma orqali saqlaymiz.
    const matchingWords = await this.prisma.words.findMany({
      where: {
        ...baseWhere,
        id: {
          in: candidates.map((candidate) => candidate.id),
        },
      },
      include,
    });

    // PostgreSQL qaytargan relevance tartibini saqlaymiz.
    const orderMap = new Map(
      candidates.map((candidate, index) => [candidate.id, index]),
    );

    matchingWords.sort(
      (a, b) =>
        (orderMap.get(a.id) ?? Infinity) -
        (orderMap.get(b.id) ?? Infinity),
    );

    const words = matchingWords.slice(
      (page - 1) * 20,
      page * 20,
    );

    return successRes(words);
  }


  async addRecentSearch(
    userId: number,
    wordId: number,
    isReverse: boolean,
    searchedTerm?: string,
  ) {
    const word = await this.prisma.words.findUnique({
      where: { id: wordId },
      select: { id: true },
    });

    if (!word) {
      throw new NotFoundException("So'z topilmadi");
    }

    await this.prisma.recentWordSearch.upsert({
      where: {
        user_id_word_id_is_reverse: {
          user_id: userId,
          word_id: wordId,
          is_reverse: isReverse,
        },
      },
      create: {
        user_id: userId,
        word_id: wordId,
        is_reverse: isReverse,
        searched_term: searchedTerm?.trim() || null,
        searched_at: new Date(),
      },
      update: {
        searched_term: searchedTerm?.trim() || null,
        searched_at: new Date(),
      },
    });

    return successRes({ saved: true });
  }

  async getRecentSearches(userId: number) {
    const records = await this.prisma.recentWordSearch.findMany({
      where: { user_id: userId },
      orderBy: { searched_at: 'desc' },
      take: 10,
      include: {
        word: {
          include: {
            dictionary: {
              include: {
                source_language: true,
                target_language: true,
              },
            },
            pronunciations: {
              orderBy: { id: 'asc' },
              take: 1,
            },
            translations: {
              orderBy: { position: 'asc' },
            },
            meanings: {
              orderBy: { position: 'asc' },
              include: {
                translations: {
                  orderBy: { position: 'asc' },
                },
              },
            },
          },
        },
      },
    });

    const result = records.map((record) => {
      const word = record.word;
      const dictionary = word.dictionary;

      const translations = [
        ...word.translations.map((item) => item.value),
        ...word.meanings.flatMap((meaning) =>
          meaning.translations.map((item) => item.value),
        ),
      ];

      const uniqueTranslations = [...new Set(translations)];

      const pronunciationValue = word.pronunciations[0]?.value ?? null;

      const pronunciation = pronunciationValue
        ? pronunciationValue.startsWith('/') &&
          pronunciationValue.endsWith('/')
          ? pronunciationValue
          : `/${pronunciationValue.replace(/^\/|\/$/g, '')}/`
        : null;

      return {
        id: record.id,
        word: record.is_reverse
          ? record.searched_term || uniqueTranslations[0] || word.value
          : word.value,
        source_language: record.is_reverse
          ? dictionary.target_language
          : dictionary.source_language,
        target_language: record.is_reverse
          ? dictionary.source_language
          : dictionary.target_language,
        translation: record.is_reverse
          ? word.value
          : uniqueTranslations[0] ?? '',
        pronunciation,
        is_reverse: record.is_reverse,
        searched_at: record.searched_at,
        word_id: word.id,
      };
    });

    return successRes(result);
  }

  async clearRecentSearches(userId: number) {
    const result = await this.prisma.recentWordSearch.deleteMany({
      where: {
        user_id: userId,
      },
    });

    return successRes({
      deleted: result.count,
      message: "Qidiruv tarixi tozalandi",
    });
  }

  async partsOfSpeech() {
    const list = await this.prisma.parts_of_speech.findMany({
      orderBy: { id: 'asc' },
    });

    const unique = new Map(
      list.map((item) => [item.title.toLowerCase(), item]),
    );

    return successRes([...unique.values()]);
  }

  async random() {
    const { _max } = await this.prisma.words.aggregate({
      _max: { id: true },
    });

    const picks = await Promise.all(
      Array.from({ length: 30 }, () =>
        this.prisma.words.findFirst({
          where: {
            id: {
              gte: Math.ceil(
                Math.random() * (_max.id ?? 0),
              ),
            },
            meanings: { some: {} },
          },
          orderBy: { id: 'asc' },
          include: {
            part_of_speech: true,
            translations: true,
            meanings: {
              include: {
                examples: true,
                translations: true,
              },
            },
          },
        }),
      ),
    );

    const unique = new Map(
      picks.flatMap((word) =>
        word ? [[word.id, word] as const] : [],
      ),
    );

    return successRes(
      [...unique.values()].slice(0, 10),
    );
  }

  async findAll() {
    const words = await this.prisma.words.findMany({
      include: {
        part_of_speech: true,
        dictionary: true,

        wordForms: {
          orderBy: { id: 'asc' },
        },

        pronunciations: {
          include: { category: true },
        },

        meanings: {
          include: {
            examples: true,
            meaningDomains: {
              include: { domain: true },
            },
            meaningProperties: {
              include: {
                property: {
                  include: { category: true },
                },
              },
            },
            collocations: true,
            translations: true,
            sourceRelations: {
              include: {
                target_meaning: {
                  include: { word: true },
                },
              },
            },
            targetRelations: {
              include: {
                source_meaning: {
                  include: { word: true },
                },
              },
            },
          },
        },

        translations: true,
      },
    });

    return successRes(words);
  }

  async findOne(id: number, userId?: number) {
    const word = await this.prisma.words.findUnique({
      where: { id },
      include: {
        part_of_speech: true,
        dictionary: true,

        wordForms: {
          orderBy: { id: 'asc' },
        },

        pronunciations: {
          include: { category: true },
        },

        meanings: {
          include: {
            examples: true,
            meaningDomains: {
              include: { domain: true },
            },
            meaningProperties: {
              include: {
                property: {
                  include: { category: true },
                },
              },
            },
            collocations: true,
            translations: true,
            sourceRelations: {
              include: {
                target_meaning: {
                  include: { word: true },
                },
              },
            },
            targetRelations: {
              include: {
                source_meaning: {
                  include: { word: true },
                },
              },
            },
          },
        },

        translations: true,

        ...(userId !== undefined && {
          userWordProgresses: {
            where: {
              user_id: userId,
            },
            select: {
              status: true,
            },
          },
        }),
      },
    });

    if (!word) {
      throw new NotFoundException("So'z topilmadi");
    }

    return successRes(word);
  }

  async update(id: number, updateWordDto: UpdateWordDto) {
    await this.findOne(id);

    const word = await this.prisma.words.update({
      where: { id },
      data: {
        ...updateWordDto,
        ...(updateWordDto.value !== undefined && {
          normalized_value: updateWordDto.value
            .trim()
            .toLowerCase(),
        }),
      },
    });

    return successRes(word);
  }

  async remove(id: number) {
    await this.findOne(id);

    const word = await this.prisma.words.delete({
      where: { id },
    });

    return successRes(word);

  }
}
