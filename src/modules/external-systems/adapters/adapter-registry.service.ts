import { Injectable, NotFoundException } from '@nestjs/common';
import { ISystemAdapter } from '../../../common/interfaces/system-adapter.interface';
import { SipagoAdapter } from './sipago/sipago.adapter';
import { SimcoAdapter } from './simco/simco.adapter';
import { SigeproAdapter } from './sigepro/sigepro.adapter';

@Injectable()
export class AdapterRegistryService {
  private readonly adapters = new Map<string, ISystemAdapter>();

  constructor(
    private readonly sipagoAdapter: SipagoAdapter,
    private readonly simcoAdapter: SimcoAdapter,
    private readonly sigeproAdapter: SigeproAdapter,
  ) {
    this.register(sipagoAdapter);
    this.register(simcoAdapter);
    this.register(sigeproAdapter);
  }

  private register(adapter: ISystemAdapter) {
    this.adapters.set(adapter.systemName, adapter);
  }

  resolve(adapterName: string): ISystemAdapter {
    const adapter = this.adapters.get(adapterName);
    if (!adapter) {
      throw new NotFoundException(`Adapter not found: ${adapterName}`);
    }
    return adapter;
  }

  getAvailableAdapters(): string[] {
    return Array.from(this.adapters.keys());
  }
}
