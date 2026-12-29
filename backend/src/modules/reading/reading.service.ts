
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../config/database/prisma.service';
import { recordDailyActivity } from '../../common/utils/daily-activity';

const chaptersInclude = {
  questions: { orderBy: { position: 'asc' as const } },
  chapters: {
    orderBy: { position: 'asc' as const },
    include: {
      sections: {
        orderBy: { position: 'asc' as const },
      },
    },
  },
};

const listInclude = {
  chapters: {
    orderBy: { position: 'asc' as const },
    select: {
      id: true,
      title: true,
      position: true,
      sections: {
        orderBy: { position: 'asc' as const },
        select: {
          id: true,
          title: true,
          position: true,
        },
      },
    },
  },
};

@Injectable()
export class ReadingService {
  constructor(private readonly prisma: PrismaService) { }

  // =========================
  // READING LIBRARY
  // =========================

  library() {
    return this.prisma.readingDocument.findMany({
      where: {
        source: 'ADMIN',
        isPublished: true,
      },
      include: listInclude,
      orderBy: { updatedAt: 'desc' },
    });
  }

  adminLibrary() {
    return this.prisma.readingDocument.findMany({
      where: { source: 'ADMIN' },
      include: listInclude,
      orderBy: { updatedAt: 'desc' },
    });
  }

  mine(userId: number) {
    return this.prisma.readingDocument.findMany({
      where: {
        ownerId: userId,
        source: 'USER',
      },
      include: listInclude,
      orderBy: { updatedAt: 'desc' },
    });
  }

  // =========================
  // CREATE READING DOCUMENT
  // =========================

  async createDocument(
    ownerId: number | null,
    body: any,
    admin: boolean,
  ) {
    const title = String(body?.title ?? '').trim();
    const content = String(body?.content ?? '').trim();

    if (!title || !content) {
      throw new BadRequestException(
        'Title and reading content are required',
      );
    }

    if (title.length > 200) {
      throw new BadRequestException('Title is too long');
    }

    const chunks = this.splitContent(content);
    const questions = Array.isArray(body.questions) ? body.questions : [];
    const preparedQuestions = questions.slice(0, 30).map((question: any, index: number) => {
      const prompt = String(question?.prompt ?? '').trim();
      const options = Array.isArray(question?.options)
        ? question.options.map((option: any) => String(option).trim()).filter(Boolean).slice(0, 5)
        : [];
      const correctIndex = Number(question?.correctIndex);
      if (!prompt || prompt.length > 500 || options.length < 2 || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
        throw new BadRequestException(`Reading question ${index + 1} is invalid`);
      }
      return { prompt, options, correctIndex, explanation: question?.explanation ? String(question.explanation).slice(0, 2000) : null, position: index + 1 };
    });

    return this.prisma.readingDocument.create({
      data: {
        title,

        description: body.description
          ? String(body.description).slice(0, 2000)
          : null,

        type: ['QUICK', 'ARTICLE', 'BOOK'].includes(body.type)
          ? body.type
          : 'QUICK',

        languageCode: body.languageCode
          ? String(body.languageCode).slice(0, 12)
          : null,

        category: body.category
          ? String(body.category).slice(0, 80)
          : null,

        level: body.level
          ? String(body.level).slice(0, 12)
          : null,

        source: admin ? 'ADMIN' : 'USER',

        isPublished: admin ? Boolean(body.isPublished) : false,

        ownerId,

        ...(preparedQuestions.length ? { questions: { create: preparedQuestions } } : {}),

        chapters: {
          create: {
            title: 'Reading',
            position: 1,

            sections: {
              create: chunks.map((chunk, i) => ({
                content: chunk,
                position: i + 1,
                title: chunks.length > 1
                  ? `Part ${i + 1}`
                  : null,
              })),
            },
          },
        },
      },

      include: chaptersInclude,
    });
  }

  // =========================
  // DELETE USER DOCUMENT
  // =========================

  async deleteMine(userId: number, id: string) {
    const doc = await this.prisma.readingDocument.findFirst({
      where: {
        id,
        ownerId: userId,
        source: 'USER',
      },
    });

    if (!doc) {
      throw new NotFoundException(
        'Your reading document was not found',
      );
    }

    return this.prisma.readingDocument.delete({
      where: { id },
    });
  }

  // =========================
  // ADMIN DOCUMENT MANAGEMENT
  // =========================

  async updateAdminDocument(id: string, body: any) {
    await this.adminDocument(id);

    const data: any = {};

    for (const key of [
      'title',
      'description',
      'category',
      'level',
      'languageCode',
    ]) {
      if (body[key] !== undefined) {
        data[key] = body[key];
      }
    }

    if (body.isPublished !== undefined) {
      data.isPublished = Boolean(body.isPublished);
    }

    if (
      body.type &&
      ['QUICK', 'ARTICLE', 'BOOK'].includes(body.type)
    ) {
      data.type = body.type;
    }

    return this.prisma.readingDocument.update({
      where: { id },
      data,
      include: chaptersInclude,
    });
  }

  async deleteAdminDocument(id: string) {
    await this.adminDocument(id);

    return this.prisma.readingDocument.delete({
      where: { id },
    });
  }

  // =========================
  // GET READING DOCUMENT
  // =========================

  async adminGetDocument(userId: number, id: string) {
    const doc = await this.prisma.readingDocument.findFirst({
      where: {
        id,
        source: 'ADMIN',
      },

      include: {
        ...chaptersInclude,

        annotations: {
          where: { userId },
          include: {
            marker: true,
            collection: true,
          },
        },

        progress: {
          where: { userId },
        },
      },
    });

    if (!doc) {
      throw new NotFoundException(
        'Admin reading document not found',
      );
    }

    return doc;
  }

  async getDocument(userId: number, id: string) {
    const doc = await this.prisma.readingDocument.findFirst({
      where: {
        id,
        OR: [
          { ownerId: userId },
          {
            source: 'ADMIN',
            isPublished: true,
          },
        ],
      },

      include: {
        ...chaptersInclude,
        // Keep correctIndex private. The server grades comprehension submissions.
        questions: {
          orderBy: { position: 'asc' },
          select: {
            id: true,
            prompt: true,
            options: true,
            position: true,
          },
        },
        annotations: {
          where: { userId },
          include: {
            marker: true,
            collection: true,
          },
        },
        progress: {
          where: { userId },
        },
      },
    });

    if (!doc) {
      throw new NotFoundException(
        'Reading document not found',
      );
    }

    await recordDailyActivity(this.prisma, userId, 'reading_docs', id, 1, true);
    return doc;
  }

  async submitComprehension(userId: number, documentId: string, body: any) {
    const doc = await this.prisma.readingDocument.findFirst({
      where: {
        id: documentId,
        OR: [{ ownerId: userId }, { source: 'ADMIN', isPublished: true }],
      },
      include: { questions: { orderBy: { position: 'asc' } } },
    });
    if (!doc) throw new NotFoundException('Reading document not found');
    if (!doc.questions.length) throw new BadRequestException('This reading has no comprehension questions.');

    const submitted = Array.isArray(body?.answers) ? body.answers : [];
    if (submitted.length !== doc.questions.length) {
      throw new BadRequestException('Please answer every reading question.');
    }

    const answerMap = new Map<string, number>();
    for (const answer of submitted) {
      const questionId = String(answer?.questionId ?? '');
      const answerIndex = Number(answer?.answerIndex);
      if (!questionId || !Number.isInteger(answerIndex)) {
        throw new BadRequestException('One or more answers are invalid.');
      }
      answerMap.set(questionId, answerIndex);
    }

    const results = doc.questions.map((question) => {
      const selectedIndex = answerMap.get(question.id);
      if (selectedIndex === undefined || selectedIndex < 0 || selectedIndex >= (question.options as string[]).length) {
        throw new BadRequestException('One or more answers are invalid.');
      }
      return {
        questionId: question.id,
        selectedIndex,
        correctIndex: question.correctIndex,
        correct: selectedIndex === question.correctIndex,
        explanation: question.explanation,
      };
    });
    const score = results.filter((result) => result.correct).length;
    await recordDailyActivity(this.prisma, userId, 'quiz_answers', `reading-${documentId}`, submitted.length);
    return { score, total: results.length, results };
  }

  // Server-side marker notebook summary. Counts are computed in the database.
  async markerAnnotationSummary(userId: number) {
    const grouped = await this.prisma.readingAnnotation.groupBy({
      by: ['markerId'],
      where: {
        userId,
        markerId: { not: null },
        document: { OR: [{ ownerId: userId }, { source: 'ADMIN', isPublished: true }] },
      },
      _count: { _all: true },
    });
    const markerIds = grouped.map((row) => row.markerId).filter((id): id is string => Boolean(id));
    if (!markerIds.length) return [];
    const markers = await this.prisma.markerCategory.findMany({
      where: { userId, id: { in: markerIds } },
      orderBy: { name: 'asc' },
    });
    return markers.map((marker) => ({
      marker,
      count: grouped.find((row) => row.markerId === marker.id)?._count._all ?? 0,
    }));
  }

  async markerAnnotationPage(userId: number, query: any) {
    const markerId = String(query.markerId ?? '');
    if (!markerId) throw new BadRequestException('markerId is required');
    await this.ownMarker(userId, markerId);

    const page = Math.max(1, Math.floor(Number(query.page) || 1));
    const limit = Math.min(50, Math.max(1, Math.floor(Number(query.limit) || 25)));
    const search = String(query.search ?? '').trim().slice(0, 120);
    const sort = String(query.sort ?? 'recent');
    const where: any = {
      userId,
      markerId,
      document: { OR: [{ ownerId: userId }, { source: 'ADMIN', isPublished: true }] },
    };
    if (search) {
      where.OR = [
        { selectedText: { contains: search, mode: 'insensitive' } },
        { note: { contains: search, mode: 'insensitive' } },
        { document: { title: { contains: search, mode: 'insensitive' } } },
        { section: { content: { contains: search, mode: 'insensitive' } } },
      ];
    }
    const orderBy = sort === 'az'
      ? { selectedText: 'asc' as const }
      : sort === 'za'
        ? { selectedText: 'desc' as const }
        : { createdAt: sort === 'oldest' ? 'asc' as const : 'desc' as const };

    const [items, total] = await Promise.all([
      this.prisma.readingAnnotation.findMany({
        where,
        include: {
          marker: true,
          collection: true,
          document: { select: { id: true, title: true } },
          section: { select: { content: true } },
        },
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.readingAnnotation.count({ where }),
    ]);
    return {
      items: items.map((item) => ({
        annotation: {
          id: item.id,
          sectionId: item.sectionId,
          selectedText: item.selectedText,
          startOffset: item.startOffset,
          endOffset: item.endOffset,
          note: item.note,
          marker: item.marker,
          collection: item.collection,
          createdAt: item.createdAt,
        },
        marker: item.marker,
        document: item.document,
        sectionContent: item.section.content,
      })),
      total,
      page,
      limit,
      pageCount: Math.max(1, Math.ceil(total / limit)),
    };
  }

  // =========================
  // PRIVATE COLLECTIONS
  // =========================

  collections(userId: number) {
    return this.prisma.readingCollection.findMany({
      where: { userId },

      include: {
        _count: {
          select: {
            annotations: true,
          },
        },

        annotations: {
          where: { userId },

          select: {
            id: true,
            selectedText: true,
            note: true,
            startOffset: true,
            endOffset: true,

            document: {
              select: {
                id: true,
                title: true,
              },
            },

            section: {
              select: {
                content: true,
              },
            },
          },

          orderBy: {
            createdAt: 'desc',
          },
          take: 8,
        },
      },

      orderBy: {
        updatedAt: 'desc',
      },
    });
  }

  // CREATE COLLECTION

  async createCollection(userId: number, body: any) {
    const name = String(body?.name ?? '').trim();
    const color = String(body?.color ?? '#1F6F5C');

    if (!name || name.length > 80) {
      throw new BadRequestException(
        'Collection name is required (max 80 characters)',
      );
    }

    if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
      throw new BadRequestException(
        'Choose a valid hex color',
      );
    }

    return this.prisma.readingCollection.create({
      data: {
        userId,
        name,
        color,

        description: body.description
          ? String(body.description).slice(0, 240)
          : null,
      },

      include: {
        _count: {
          select: {
            annotations: true,
          },
        },
      },
    });
  }

  // UPDATE COLLECTION

  async updateCollection(
    userId: number,
    id: string,
    body: any,
  ) {
    await this.ownCollection(userId, id);

    const data: any = {};

    if (body.name !== undefined) {
      const name = String(body.name).trim();

      if (!name || name.length > 80) {
        throw new BadRequestException(
          'Collection name is required (max 80 characters)',
        );
      }

      data.name = name;
    }

    if (body.description !== undefined) {
      data.description = body.description
        ? String(body.description).slice(0, 240)
        : null;
    }

    if (body.color !== undefined) {
      if (!/^#[0-9a-fA-F]{6}$/.test(body.color)) {
        throw new BadRequestException(
          'Choose a valid hex color',
        );
      }

      data.color = body.color;
    }

    return this.prisma.readingCollection.update({
      where: { id },
      data,

      include: {
        _count: {
          select: {
            annotations: true,
          },
        },
      },
    });
  }

  // DELETE COLLECTION

  async deleteCollection(userId: number, id: string) {
    await this.ownCollection(userId, id);

    return this.prisma.readingCollection.delete({
      where: { id },
    });
  }

  // =========================
  // PRIVATE MARKERS
  // =========================

  markers(userId: number) {
    return this.prisma.markerCategory.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
  }

  // CREATE MARKER

  async createMarker(userId: number, body: any) {
    const name = String(body?.name ?? '').trim();
    const color = String(body?.color ?? '');

    if (!name || name.length > 80) {
      throw new BadRequestException(
        'Marker name is required (max 80 characters)',
      );
    }

    if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
      throw new BadRequestException(
        'Choose a valid hex color',
      );
    }

    return this.prisma.markerCategory.create({
      data: {
        userId,
        name,
        color,
      },
    });
  }

  // UPDATE MARKER

  async updateMarker(
    userId: number,
    id: string,
    body: any,
  ) {
    await this.ownMarker(userId, id);

    const data: any = {};

    if (body.name !== undefined) {
      const name = String(body.name).trim();

      if (!name || name.length > 80) {
        throw new BadRequestException(
          'Marker name is required (max 80 characters)',
        );
      }

      data.name = name;
    }

    if (body.color !== undefined) {
      if (!/^#[0-9a-fA-F]{6}$/.test(body.color)) {
        throw new BadRequestException(
          'Choose a valid hex color',
        );
      }

      data.color = body.color;
    }

    return this.prisma.markerCategory.update({
      where: { id },
      data,
    });
  }

  // DELETE MARKER

  async deleteMarker(userId: number, id: string) {
    await this.ownMarker(userId, id);

    return this.prisma.markerCategory.delete({
      where: { id },
    });
  }

  // =========================
  // READING ANNOTATIONS
  // =========================

  async createAnnotation(
    userId: number,
    documentId: string,
    body: any,
  ) {
    await this.getDocument(userId, documentId);

    const sectionId = String(body?.sectionId ?? '');

    const section = await this.prisma.readingSection.findFirst({
      where: {
        id: sectionId,
        chapter: {
          documentId,
        },
      },
    });

    if (!section) {
      throw new NotFoundException(
        'Reading section not found',
      );
    }

    const startOffset = Number(body.startOffset);
    const endOffset = Number(body.endOffset);
    const selectedText = String(
      body.selectedText ?? '',
    ).trim();

    if (
      !selectedText ||
      !Number.isInteger(startOffset) ||
      !Number.isInteger(endOffset) ||
      startOffset < 0 ||
      endOffset <= startOffset ||
      endOffset > section.content.length
    ) {
      throw new BadRequestException(
        'Invalid text selection',
      );
    }

    if (
      section.content.slice(startOffset, endOffset) !==
      selectedText
    ) {
      throw new BadRequestException(
        'Selected text does not match the document',
      );
    }

    if (body.markerId) {
      await this.ownMarker(
        userId,
        String(body.markerId),
      );
    }

    if (body.collectionId) {
      await this.ownCollection(
        userId,
        String(body.collectionId),
      );
    }

    const overlap =
      await this.prisma.readingAnnotation.findFirst({
        where: {
          userId,
          sectionId,
          startOffset: { lt: endOffset },
          endOffset: { gt: startOffset },
        },
      });

    if (overlap) {
      throw new BadRequestException(
        'This text already has a highlight. Remove or edit the existing highlight first.',
      );
    }

    return this.prisma.readingAnnotation.create({
      data: {
        userId,
        documentId,
        sectionId,

        markerId: body.markerId || null,
        collectionId: body.collectionId || null,

        selectedText,
        startOffset,
        endOffset,

        note: body.note
          ? String(body.note)
          : null,
      },

      include: {
        marker: true,
        collection: true,
      },
    });
  }

  // UPDATE ANNOTATION

  async updateAnnotation(
    userId: number,
    documentId: string,
    annotationId: string,
    body: any,
  ) {
    const annotation =
      await this.prisma.readingAnnotation.findFirst({
        where: {
          id: annotationId,
          documentId,
          userId,
        },
      });

    if (!annotation) {
      throw new NotFoundException(
        'Annotation not found',
      );
    }

    if (body.markerId) {
      await this.ownMarker(
        userId,
        String(body.markerId),
      );
    }

    if (body.collectionId) {
      await this.ownCollection(
        userId,
        String(body.collectionId),
      );
    }

    return this.prisma.readingAnnotation.update({
      where: { id: annotationId },

      data: {
        ...(body.note !== undefined
          ? { note: String(body.note) }
          : {}),

        ...(body.markerId !== undefined
          ? { markerId: body.markerId || null }
          : {}),

        ...(body.collectionId !== undefined
          ? { collectionId: body.collectionId || null }
          : {}),
      },

      include: {
        marker: true,
        collection: true,
      },
    });
  }

  // DELETE ANNOTATION

  async deleteAnnotation(
    userId: number,
    documentId: string,
    annotationId: string,
  ) {
    const annotation =
      await this.prisma.readingAnnotation.findFirst({
        where: {
          id: annotationId,
          documentId,
          userId,
        },
      });

    if (!annotation) {
      throw new NotFoundException(
        'Annotation not found',
      );
    }

    return this.prisma.readingAnnotation.delete({
      where: { id: annotationId },
    });
  }

  // =========================
  // READING PROGRESS
  // =========================

  async saveProgress(
    userId: number,
    documentId: string,
    body: any,
  ) {
    await this.getDocument(userId, documentId);

    const sectionId = body.sectionId
      ? String(body.sectionId)
      : null;

    if (sectionId) {
      const section =
        await this.prisma.readingSection.findFirst({
          where: {
            id: sectionId,
            chapter: {
              documentId,
            },
          },
        });

      if (!section) {
        throw new NotFoundException(
          'Reading section not found',
        );
      }
    }

    const offset = Math.max(
      0,
      Math.floor(Number(body.offset) || 0),
    );

    const saved = await this.prisma.readingProgress.upsert({
      where: {
        userId_documentId: {
          userId,
          documentId,
        },
      },

      create: {
        userId,
        documentId,
        sectionId,
        offset,
      },

      update: {
        sectionId,
        offset,
      },
    });
    if (offset > 20) {
      await recordDailyActivity(this.prisma, userId, 'reading_docs', documentId, 1, true);
    }
    return saved;
  }

  // =========================
  // PRIVATE HELPERS
  // =========================

  private async adminDocument(id: string) {
    const doc =
      await this.prisma.readingDocument.findFirst({
        where: {
          id,
          source: 'ADMIN',
        },
      });

    if (!doc) {
      throw new NotFoundException(
        'Admin reading document not found',
      );
    }

    return doc;
  }

  private async ownCollection(
    userId: number,
    id: string,
  ) {
    const collection =
      await this.prisma.readingCollection.findFirst({
        where: {
          id,
          userId,
        },
      });

    if (!collection) {
      throw new ForbiddenException(
        'Collection does not belong to this user',
      );
    }

    return collection;
  }

  private async ownMarker(
    userId: number,
    id: string,
  ) {
    const marker =
      await this.prisma.markerCategory.findFirst({
        where: {
          id,
          userId,
        },
      });

    if (!marker) {
      throw new ForbiddenException(
        'Marker does not belong to this user',
      );
    }

    return marker;
  }

  // =========================
  // CONTENT SPLITTER
  // =========================

  private splitContent(content: string) {
    const paragraphs = content
      .split(/\n{2,}/)
      .map((part) => part.trim())
      .filter(Boolean);

    const chunks: string[] = [];
    let current = '';

    for (
      const paragraph of paragraphs.length
        ? paragraphs
        : [content]
    ) {
      if (
        current &&
        current.length + paragraph.length + 2 > 4000
      ) {
        chunks.push(current);
        current = '';
      }

      if (paragraph.length > 4000) {
        if (current) {
          chunks.push(current);
          current = '';
        }

        let remaining = paragraph;

        while (remaining.length > 4000) {
          let cut = remaining.lastIndexOf(' ', 4000);

          if (cut < 2500) {
            cut = 4000;
          }

          chunks.push(
            remaining.slice(0, cut).trim(),
          );

          remaining = remaining
            .slice(cut)
            .trimStart();
        }

        if (remaining) {
          current = remaining;
        }
      } else {
        current = current
          ? `${current}\n\n${paragraph}`
          : paragraph;
      }
    }

    if (current) {
      chunks.push(current);
    }

    return chunks.length
      ? chunks
      : [content];
  }
}
