import { PartialType } from '@nestjs/mapped-types';
import { CreateMeaningRelationDto } from './create-meaning-relation.dto';

export class UpdateMeaningRelationDto extends PartialType(
    CreateMeaningRelationDto,
) { }