import { IsInt, IsString, MaxLength } from 'class-validator';

export class NoteDto {
  @IsInt() word_id!: number;
}

export class NoteTextDto {
  @IsString() @MaxLength(2000) note!: string;
}
