import { registerModel } from './ModelRegistry';
import { MODELS } from './models';

for (const model of MODELS) {
  registerModel(model);
}
