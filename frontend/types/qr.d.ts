declare module 'qrcode-terminal/vendor/QRCode' {
  export default class QRCode {
    constructor(version: number, errorCorrection: number);
    addData(data: string): void;
    make(): void;
    getModuleCount(): number;
    isDark(row: number, column: number): boolean;
  }
}
