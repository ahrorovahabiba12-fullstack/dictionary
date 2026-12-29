import { PartialType } from '@nestjs/swagger';
import { CreateMeaningPropertyDto } from './create-meaning-property.dto';

export class UpdateMeaningPropertyDto extends PartialType(CreateMeaningPropertyDto) {}
