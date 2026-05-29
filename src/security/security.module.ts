import { Module } from '@nestjs/common';
import { CryptoService } from './crypto.service';
import { SecretRedactionService } from './secret-redaction.service';

@Module({
  providers: [CryptoService, SecretRedactionService],
  exports: [CryptoService, SecretRedactionService],
})
export class SecurityModule {}
