/** Runs at most `concurrency` tasks and holds at most `maxQueued` waiting ones. */
export class JobQueue {
  private active = 0;
  private readonly waiting: Array<() => Promise<void>> = [];

  constructor(
    private readonly concurrency: number,
    private readonly maxQueued: number,
  ) {}

  get isFull(): boolean {
    return this.active >= this.concurrency && this.waiting.length >= this.maxQueued;
  }

  add(task: () => Promise<void>): boolean {
    if (this.isFull) return false;
    this.waiting.push(task);
    this.drain();
    return true;
  }

  private drain(): void {
    while (this.active < this.concurrency && this.waiting.length > 0) {
      const task = this.waiting.shift()!;
      this.active += 1;
      void task()
        .catch(() => undefined) // Tasks record their own failures.
        .finally(() => {
          this.active -= 1;
          this.drain();
        });
    }
  }
}
