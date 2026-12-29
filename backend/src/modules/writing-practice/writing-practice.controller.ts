import {
  BadGatewayException,
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { AuthGuard } from '../../common/guard/jwt-auth.guard';
import { RolesGuard } from '../../common/guard/roles.guard';
import { AccessRoles } from '../../common/decorator/roles.decorator';
import { Roles } from '../../common/enum';
import { PrismaService } from '../../config/database/prisma.service';

class CheckWritingDto {
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  sentence!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  targetWord!: string;
}

function targetWordForms(word: string): string[] {
  const base = word.toLocaleLowerCase();
  const forms = new Set([base]);

  if (base.endsWith('e')) {
    forms.add(`${base.slice(0, -1)}ing`);
    forms.add(`${base}d`);
    forms.add(`${base}s`);
  } else if (base.endsWith('y')) {
    forms.add(`${base.slice(0, -1)}ies`);
    forms.add(`${base.slice(0, -1)}ied`);
    forms.add(`${base}ing`);
  } else {
    forms.add(`${base}s`);
    forms.add(`${base}ed`);
    forms.add(`${base}ing`);
  }

  return [...forms];
}

function containsTargetWord(sentence: string, targetWord: string): boolean {
  return targetWordForms(targetWord).some((form) => {
    const escaped = form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    return new RegExp(
      `(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`,
      'iu',
    ).test(sentence);
  });
}

function explainChanges(original: string, corrected: string): string[] {
  const tokenize = (value: string) =>
    value.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)?/gu) ?? [];

  const before = tokenize(original);
  const after = tokenize(corrected);

  const beforeLower = before.map((word) => word.toLowerCase());
  const afterLower = after.map((word) => word.toLowerCase());

  const changes: string[] = [];

  if (
    beforeLower.length === afterLower.length &&
    beforeLower.every((word, index) => word === afterLower[index]) &&
    before.some((word, index) => word !== after[index])
  ) {
    changes.push('Capitalization: katta-kichik harflar tuzatildi.');
  }

  const sortedBefore = [...beforeLower].sort();
  const sortedAfter = [...afterLower].sort();

  const sameWords =
    beforeLower.length === afterLower.length &&
    sortedBefore.every((word, index) => word === sortedAfter[index]);

  if (
    sameWords &&
    beforeLower.some((word, index) => word !== afterLower[index])
  ) {
    changes.push('Word order: so‘zlarning gapdagi tartibi o‘zgartirildi.');
  } else if (
    beforeLower.length !== afterLower.length ||
    beforeLower.some((word, index) => word !== afterLower[index])
  ) {
    let prefix = 0;

    while (
      prefix < beforeLower.length &&
      prefix < afterLower.length &&
      beforeLower[prefix] === afterLower[prefix]
    ) {
      prefix++;
    }

    let suffix = 0;

    while (
      suffix < beforeLower.length - prefix &&
      suffix < afterLower.length - prefix &&
      beforeLower[beforeLower.length - 1 - suffix] ===
      afterLower[afterLower.length - 1 - suffix]
    ) {
      suffix++;
    }

    const removed = before.slice(prefix, before.length - suffix);
    const added = after.slice(prefix, after.length - suffix);

    const functionWords = new Set([
      'to', 'a', 'an', 'the', 'of', 'in', 'on',
      'at', 'for', 'with', 'by', 'do', 'does',
      'did', 'not', 'be', 'been', 'being',
    ]);

    const isGrammarChange = [...removed, ...added].some((word) =>
      functionWords.has(word.toLowerCase()),
    );

    if (isGrammarChange) {
      if (removed.length === 0) {
        changes.push(`Grammar: "${added.join(' ')}" qo‘shildi.`);
      } else if (added.length === 0) {
        changes.push(`Grammar: "${removed.join(' ')}" olib tashlandi.`);
      } else {
        changes.push(
          `Grammar: "${removed.join(' ')}" → "${added.join(' ')}" qilib tuzatildi.`,
        );
      }
    } else {
      changes.push(
        `Grammar / word choice: "${removed.join(' ') || '—'}" → "${added.join(' ') || '—'}".`,
      );
    }
  }

  const beforePunctuation =
    original.match(/[.,!?;:]+/g) ?? [];

  const afterPunctuation =
    corrected.match(/[.,!?;:]+/g) ?? [];

  if (
    JSON.stringify(beforePunctuation) !==
    JSON.stringify(afterPunctuation)
  ) {
    changes.push('Punctuation: tinish belgilari tuzatildi.');
  }

  return changes;
}

function grammarExplanations(
  original: string,
  corrected: string,
): Array<{
  title: string;
  explanation: string;
  rule: string;
  examples: string[];
}> {
  const before = original.toLowerCase().trim();
  const after = corrected.toLowerCase().trim();

  const explanations: Array<{
    title: string;
    explanation: string;
    rule: string;
    examples: string[];
  }> = [];

  // Past Simple: go -> went
  if (
    /\byesterday\b/.test(before) &&
    /\bgo\b/.test(before) &&
    /\bwent\b/.test(after)
  ) {
    explanations.push({
      title: 'Past Simple — o‘tgan zamon',
      explanation:
        'O‘tmishda sodir bo‘lgan va tugagan harakatlar uchun Past Simple ishlatiladi. Yesterday o‘tgan vaqtni bildiradi. Go fe’lining o‘tgan zamondagi shakli went bo‘ladi.',
      rule: 'Subject + Verb 2 + Object',
      examples: [
        'I went to school yesterday.',
        'She visited her friend last week.',
        'We watched a movie yesterday.',
      ],
    });
  }

  // Present Continuous: is work -> is working
  if (
    /\b(am|is|are)\s+[a-z]+\b/.test(before) &&
    /\b(am|is|are)\s+[a-z]+ing\b/.test(after)
  ) {
    explanations.push({
      title: 'Present Continuous — hozirgi davomiy zamon',
      explanation:
        'Hozir sodir bo‘layotgan yoki ayni paytda davom etayotgan harakatlar uchun Present Continuous ishlatiladi. Asosiy fe’lga -ing qo‘shimchasi qo‘shiladi.',
      rule: 'Subject + am/is/are + Verb-ing',
      examples: [
        'She is working now.',
        'He is studying English.',
        'They are playing football.',
      ],
    });
  }

  // Article: an teacher -> a teacher
  if (
    /\ban\s+teacher\b/.test(before) &&
    /\ba\s+teacher\b/.test(after)
  ) {
    explanations.push({
      title: 'Articles — a va an',
      explanation:
        'A undosh tovush bilan boshlanadigan birlikdagi sanaladigan otlardan oldin ishlatiladi. An esa unli tovush bilan boshlanadigan so‘zlardan oldin ishlatiladi.',
      rule: 'a + consonant sound; an + vowel sound',
      examples: [
        'She is a teacher.',
        'I have an apple.',
        'He is a student.',
      ],
    });
  }

  // Missing article: have cat -> have a cat
  if (
    /\b(have|has)\s+cat\b/.test(before) &&
    /\b(have|has)\s+a\s+cat\b/.test(after)
  ) {
    explanations.push({
      title: 'Articles — birlikdagi sanaladigan otlar',
      explanation:
        'Birlikdagi sanaladigan ot oldidan odatda a yoki an artikli ishlatiladi.',
      rule: 'Subject + have/has + a/an + singular noun',
      examples: [
        'I have a cat.',
        'She has a book.',
        'He has an umbrella.',
      ],
    });
  }

  // interested on -> interested in
  if (
    /\binterested\s+on\b/.test(before) &&
    /\binterested\s+in\b/.test(after)
  ) {
    explanations.push({
      title: 'Prepositions — interested in',
      explanation:
        'Interested sifatidan keyin odatda in predlogi ishlatiladi. Biror narsaga qiziqishni ifodalash uchun interested in birikmasidan foydalaniladi.',
      rule: 'be interested in + noun / verb-ing',
      examples: [
        'I am interested in music.',
        'She is interested in learning English.',
        'They are interested in science.',
      ],
    });
  }

  // arrived to -> arrived at
  if (
    /\barrived\s+to\b/.test(before) &&
    /\barrived\s+at\b/.test(after)
  ) {
    explanations.push({
      title: 'Prepositions — arrive at / arrive in',
      explanation:
        'Arrive fe’li bilan joyga yetib kelishni ifodalashda at yoki in ishlatiladi. Odatda aniq bir joy uchun at, shahar yoki mamlakat uchun in ishlatiladi.',
      rule: 'arrive at + specific place; arrive in + city/country',
      examples: [
        'She arrived at school.',
        'We arrived at the station.',
        'They arrived in London.',
      ],
    });
  }

  // two book -> two books
  if (
    /\btwo\s+book\b/.test(before) &&
    /\btwo\s+books\b/.test(after)
  ) {
    explanations.push({
      title: 'Singular and Plural — birlik va ko‘plik',
      explanation:
        'Sanaladigan otlar soni bittadan ko‘p bo‘lsa, odatda ko‘plik shaklida ishlatiladi. Book so‘ziga -s qo‘shimchasi qo‘shiladi.',
      rule: 'number greater than one + plural noun',
      examples: [
        'I have two books.',
        'She has three pens.',
        'We bought four apples.',
      ],
    });
  }

  // many student -> many students
  if (
    /\bmany\s+student\b/.test(before) &&
    /\bmany\s+students\b/.test(after)
  ) {
    explanations.push({
      title: 'Many + plural nouns',
      explanation:
        'Many ko‘plikdagi sanaladigan otlar bilan ishlatiladi. Shuning uchun undan keyingi ot ko‘plik shaklida bo‘lishi kerak.',
      rule: 'many + plural countable noun',
      examples: [
        'There are many students.',
        'I have many friends.',
        'There are many books.',
      ],
    });
  }

  // she like -> she likes
  if (
    /\b(he|she|it)\s+like\b/.test(before) &&
    /\b(he|she|it)\s+likes\b/.test(after)
  ) {
    explanations.push({
      title: 'Present Simple — he / she / it',
      explanation:
        'Present Simple zamonida he, she yoki it bilan kelgan asosiy fe’l odatda -s yoki -es qo‘shimchasini oladi.',
      rule: 'Subject (he/she/it) + Verb-s/es',
      examples: [
        'She likes reading.',
        'He works every day.',
        'It looks beautiful.',
      ],
    });
  }

  // he don't -> he doesn't
  if (
    /\b(he|she|it)\s+don't\b/.test(before) &&
    /\b(he|she|it)\s+doesn't\b/.test(after)
  ) {
    explanations.push({
      title: 'Present Simple — doesn’t',
      explanation:
        'Present Simple inkor gapida he, she yoki it bilan doesn’t ishlatiladi. Doesn’t dan keyin fe’lning asosiy shakli keladi.',
      rule: 'Subject (he/she/it) + doesn’t + base verb',
      examples: [
        'He doesn’t play football.',
        'She doesn’t like coffee.',
        'It doesn’t work.',
      ],
    });
  }

  return explanations;
}

@UseGuards(AuthGuard, RolesGuard)
@AccessRoles(Roles.USER, Roles.SUPERADMIN)
@Controller('writing-practice')
export class WritingPracticeController {
  constructor(private readonly prisma: PrismaService) { }

  @Get('word/:wordId')
  async getWord(@Param('wordId', ParseIntPipe) wordId: number) {
    const word = await this.prisma.words.findUnique({
      where: { id: wordId },
      include: {
        dictionary: {
          select: {
            id: true,
            title: true,
            source_language_id: true,
            target_language_id: true,
          },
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
            examples: {
              orderBy: { id: 'asc' },
            },
          },
        },
      },
    });

    if (!word) {
      throw new NotFoundException('So‘z topilmadi.');
    }

    return word;
  }

  @Post('check')
  async check(@Body() dto: CheckWritingDto) {
    const sentence = dto.sentence.trim();
    const targetWord = dto.targetWord.trim();

    if (!containsTargetWord(sentence, targetWord)) {
      throw new BadRequestException(
        `Jumlada “${targetWord}” so‘zi yoki uning grammatik shakli ishlatilishi kerak.`,
      );
    }

    let response: Response;

    try {
      response = await fetch(
        process.env.WRITING_AI_URL || 'http://127.0.0.1:8001/correct',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sentence }),
          signal: AbortSignal.timeout(120000),
        },
      );
    } catch {
      throw new BadGatewayException(
        'AI servisga ulanib bo‘lmadi. Python AI servisni ishga tushiring.',
      );
    }

    if (!response.ok) {
      throw new BadGatewayException('AI servis jumlani tekshira olmadi.');
    }

    const payload = (await response.json()) as { corrected?: string };
    const corrected = payload.corrected?.trim();

    if (!corrected) {
      throw new BadGatewayException('AI servis bo‘sh natija qaytardi.');
    }

    const changes = explainChanges(sentence, corrected);

    const normalizeForGrammar = (value: string) =>
      value
        .toLocaleLowerCase()
        .replace(/[^\p{L}\p{N}'’\s]/gu, '')
        .replace(/\s+/g, ' ')
        .trim();

    const hasGrammarChanges = changes.some((change) =>
      /^(Grammar|Word order)/i.test(change),
    );

    const sameGrammarText =
      normalizeForGrammar(sentence) === normalizeForGrammar(corrected);

    const isCorrect = sameGrammarText && !hasGrammarChanges;

    let message: string;

    if (hasGrammarChanges) {
      message =
        'Jumlangizda grammatik yoki so‘z tartibiga oid tuzatishlar bor.';
    } else if (changes.length > 0) {
      message =
        'Jumlangiz grammatik jihatdan to‘g‘ri. Faqat katta-kichik harflar yoki tinish belgilari tuzatildi.';
    } else {
      message = 'Ajoyib! Jumlangiz grammatik jihatdan to‘g‘ri.';
    }

    const targetWordPreserved = containsTargetWord(corrected, targetWord);

    const escapedTarget = targetWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const passiveVoiceShift =
      new RegExp(
        `\\b(am|is|are|was|were)\\s+${escapedTarget}\\b`,
        'i',
      ).test(sentence) &&
      new RegExp(
        `\\b(am|is|are|was|were)\\s+${escapedTarget}(d|ed)\\b`,
        'i',
      ).test(corrected);

    const meaningWarning = !targetWordPreserved || passiveVoiceShift;

    return {
      original: sentence,
      corrected,
      targetWord,
      isCorrect,
      targetWordPreserved,
      meaningWarning,
      changes,
      grammarExplanations: grammarExplanations(sentence, corrected),
      message,
      warning: meaningWarning
        ? 'Diqqat: AI taklifi gapning ma’nosini yoki tanlangan so‘zning vazifasini o‘zgartirgan bo‘lishi mumkin. O‘zingiz nazarda tutgan ma’noga mosligini tekshiring.'
        : null,
    };
  }
}
