class BinaryReader {
    constructor(buffer) {
        this.Buffer = buffer;
        this.Location = 0;
    }

    Available() {
        return this.Location < this.Buffer.length;
    }

    IncrementLocation(bytes) {
        let current = this.Location;
        this.Location += bytes;
        return current;
    }

    ReadByte() {
        return this.Buffer.readInt8(this.IncrementLocation(1));
    }

    ReadBytes(count) {
        const buf = this.Buffer.slice(this.Location, this.Location + count);
        this.Location += count;
        return buf;
    }

    ReadShort() {
        return this.Buffer.readInt16LE(this.IncrementLocation(2));
    }

    ReadShortBE() {
        return this.Buffer.readInt16BE(this.IncrementLocation(2));
    }

    ReadInt32() {
        return this.Buffer.readInt32LE(this.IncrementLocation(4));
    }

    ReadInt32BE() {
        return this.Buffer.readInt32BE(this.IncrementLocation(4));
    }

    ReadUInt32() {
        return this.Buffer.readUInt32LE(this.IncrementLocation(4));
    }

    ReadUInt32BE() {
        return this.Buffer.readUInt32BE(this.IncrementLocation(4));
    }

    ReadInt64() {
        return this.Buffer.readBigInt64LE(this.IncrementLocation(8));
    }

    ReadFloat() {
        return this.Buffer.readFloatLE(this.IncrementLocation(4));
    }

    ReadDouble() {
        return this.Buffer.readDoubleLE(this.IncrementLocation(8));
    }

    ReadString(length, encoding = "utf8") {
        const bytes = this.ReadBytes(length);
        return bytes.toString(encoding);
    }

    ReadULEB128() {
        let result = 0;
        let shift = 0;

        while (true) {
            const byte = this.ReadByte() & 0xFF;

            result |= (byte & 0x7F) << shift;

            if ((byte & 0x80) === 0)
                break;

            shift += 7;
        }

        return result;
    }

    ReadOsuString() {
        const flag = this.ReadByte();

        // null osu string
        if (flag === 0x00) {
            return null;
        }

        // invalid string marker
        if (flag !== 0x0B) {
            throw new Error(`Invalid osu string marker: ${flag}`);
        }

        const length = this.ReadULEB128();

        return this.ReadString(length, "utf8");
    }
}

module.exports = BinaryReader;