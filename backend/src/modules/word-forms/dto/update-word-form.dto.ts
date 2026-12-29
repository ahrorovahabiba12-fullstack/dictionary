import { PartialType } from '@nestjs/swagger';
import { CreateWordFormDto } from './create-word-form.dto';

export class UpdateWordFormDto extends PartialType(CreateWordFormDto) {}
