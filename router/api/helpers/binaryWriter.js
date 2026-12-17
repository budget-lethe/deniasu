class BinaryWriter {
    constructor(arg) {
        if (Buffer.isBuffer(arg)) {
            this.Buffer = arg;
        } else if (typeof arg === "number") {
            this.Buffer = Buffer.alloc(arg);
        } else {
            throw new TypeError("Expected a Buffer or a size.");
        }

        this.Location = 0;
    }

    IncrementLocation(bytes) {
        let current = this.Location;
        this.Location += bytes;
        return current;
    }

    WriteByte(b) {
        return this.Buffer.writeInt8(b, this.IncrementLocation(1));
    }

    WriteUByte(b) {
        return this.Buffer.writeUInt8(b, this.IncrementLocation(1));
    }

    WriteBytes(b) {
        for (let i = 0; i < b.length; i++)
            this.WriteUByte(b[i])
    }

    Write(d) {
        return this.Buffer.write(d, this.IncrementLocation(d.length));
    }

    WriteShort(s) {
        return this.Buffer.writeInt16LE(s, this.IncrementLocation(2));
    }

    WriteShortBE(s) {
        return this.Buffer.writeInt16BE(s, this.IncrementLocation(2));
    }

    WriteInt32BE(n) {
        return this.Buffer.writeInt32BE(n, this.IncrementLocation(4));
    }

    WriteUInt32BE(n) {
        return this.Buffer.writeUInt32BE(n, this.IncrementLocation(4));
    }

    WriteUInt32(n) {
    return this.Buffer.writeUInt32LE(n, this.IncrementLocation(4));
    }

    WriteInt32(n) {
        return this.Buffer.writeInt32LE(n, this.IncrementLocation(4));
    }

    WriteInt64(n) {
        return this.Buffer.writeBigInt64LE(BigInt(n), this.IncrementLocation(8));
    }

    WriteFloat(f) {
        return this.Buffer.writeFloatLE(f, this.IncrementLocation(4));
    }

    WriteString(str, encoding = "utf8") {
    const length = Buffer.byteLength(str, encoding);
    return this.Buffer.write(str, this.IncrementLocation(length), length, encoding);
    }

    WriteDouble(d) {
        return this.Buffer.writeDoubleLE(d, this.IncrementLocation(8));
    }

    WriteULEB128(value) {
        value = Number(value);

        do {
            let byte = value & 0x7F;
            value >>>= 7;

            if (value !== 0)
                byte |= 0x80;

            this.WriteByte(byte);
        } while (value !== 0);
    }

    WriteOsuString(str) {
        if (str === null || str === undefined) {
            this.WriteByte(0x00);
            return;
        }

        this.WriteByte(0x0B);

        const length = Buffer.byteLength(str, "utf8");
        this.WriteULEB128(length);

        this.WriteString(str);
    }

    static GetULEB128Size(value) {
        let size = 1;

        while (value >= 0x80) {
            value >>>= 7;
            size++;
        }

        return size;
    }

    static GetOsuStringSize(str) {
        if (str == null)
            return 1; // 0x00

        const bytes = Buffer.byteLength(str, "utf8");
        return 1 + BinaryWriter.GetULEB128Size(bytes) + bytes;
    }

    ToBuffer() {
        return this.Buffer.subarray(0, this.Location);
        // or this.Buffer.slice(0, this.Location)
    }

    GetLength() {
        return this.Location;
    }
}

module.exports = BinaryWriter;