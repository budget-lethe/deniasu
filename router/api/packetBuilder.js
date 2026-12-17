const BinaryWriter = require("./helpers/binaryWriter");

/**
 * Automatically builds a payload and attaches the 7-byte Bancho header.
 * @param {number} packetId - The Bancho Packet ID enum value
 * @param {Array<[string, any]>} dataDefinitions - Array of ['type', value] pairs
 * @returns {Buffer} The fully packed Bancho packet buffer
 */
function buildPacket(packetId, dataDefinitions = []) {
    // 1. Generate the payload buffer with automatic sizing
    const payloadBuffer = buildPayload(dataDefinitions);
    const payloadLength = payloadBuffer.length;

    // 2. Allocate and write the 7-byte Bancho header
    const header = Buffer.alloc(7);
    header.writeUInt16LE(packetId, 0); 
    header.writeUInt8(0, 2); 
    header.writeInt32LE(payloadLength, 3); 

    // 3. Concat together
    if (payloadLength > 0) {
        return Buffer.concat([header, payloadBuffer]);
    }
    return header;
}

/**
 * Builds a dynamically sized payload without requiring you to calculate sizes.
 * @param {Array<[string, any]>} definitions - Array of ['type', value] pairs
 * @returns {Buffer} Trimmed buffer matching data sizes
 */
function buildPayload(definitions) {
    if (!definitions || definitions.length === 0) {
        return Buffer.alloc(0);
    }

    // Allocate a temporary 4KB block. No more guessing.
    const writer = new BinaryWriter(4096); 

    for (const [type, value] of definitions) {
        const normalizedType = type.toLowerCase();

        switch (normalizedType) {
            case "byte":      writer.WriteByte(value); break;
            case "ubyte":     writer.WriteUByte(value); break;
            case "short":     writer.WriteShort(value); break;
            case "shortbe":   writer.WriteShortBE(value); break;
            case "int32":     writer.WriteInt32(value); break;
            case "int32be":   writer.WriteInt32BE(value); break;
            case "uint32":    writer.WriteUInt32(value); break;
            case "uint32be":  writer.WriteUInt32BE(value); break;
            case "int64":     writer.WriteInt64(value); break;
            case "float":     writer.WriteFloat(value); break;
            case "double":    writer.WriteDouble(value); break;
            case "string":    writer.WriteString(value); break;
            case "osustring": writer.WriteOsuString(value); break;
            case "buffer":    writer.WriteBytes(value); break; // Raw buffers or byte arrays
            default:
                throw new Error(`Unsupported data type in packet builder: ${type}`);
        }
    }

    return writer.ToBuffer(); // Returns exact slice up to writer.Location
}

module.exports = {
    buildPacket,
    buildPayload
};