/**
 * Read raw red, green and blue values from the ELECFREAKS PlanetX color
 * sensor (IIC port) on the micro:bit.
 *
 * The sensor-handling code is adapted from ELECFREAKS' pxt-PlanetX extension
 * (MIT licence, see LICENSE). The RGB blocks are by David Ebert.
 */

//% color=#00B1ED icon="" weight=90 block="PlanetX RGB"
namespace planetxRGB {

    export enum RGBChannel {
        //% block="red"
        Red = 1,
        //% block="green"
        Green = 2,
        //% block="blue"
        Blue = 3
    }

    // Newer PlanetX color sensor
    const NEW_ADDR = 0x43

    // Older PlanetX color sensor (APDS9960)
    const APDS9960_ADDR = 0x39
    const APDS9960_ENABLE = 0x80
    const APDS9960_ATIME = 0x81
    const APDS9960_CONTROL = 0x8F
    const APDS9960_STATUS = 0x93
    const APDS9960_CDATAL = 0x94
    const APDS9960_RDATAL = 0x96
    const APDS9960_GDATAL = 0x98
    const APDS9960_BDATAL = 0x9A
    const APDS9960_GCONF4 = 0xAB
    const APDS9960_AICLEAR = 0xE7

    // Which sensor was found. Detection runs once, on the first reading.
    let probed = false
    let newSensor = false

    function i2cWriteReg(addr: number, reg: number, value: number): void {
        let buf = pins.createBuffer(2)
        buf[0] = reg
        buf[1] = value
        pins.i2cWriteBuffer(addr, buf)
    }

    function i2cReadReg(addr: number, reg: number): number {
        pins.i2cWriteNumber(addr, reg, NumberFormat.UInt8BE)
        return pins.i2cReadNumber(addr, NumberFormat.UInt8BE)
    }

    // 16-bit little-endian value stored in two consecutive registers
    function readWord(addr: number, lowReg: number): number {
        return i2cReadReg(addr, lowReg) + i2cReadReg(addr, lowReg + 1) * 256
    }

    function initSensor(): void {
        probed = true

        // Try the newer sensor first
        for (let i = 0; i < 20; i++) {
            i2cWriteReg(NEW_ADDR, 0x81, 0xCA)
            i2cWriteReg(NEW_ADDR, 0x80, 0x17)
            basic.pause(50)
            if (readWord(NEW_ADDR, 0xA4) != 0) {
                newSensor = true
                return
            }
        }

        // Fall back to the older APDS9960 sensor
        i2cWriteReg(APDS9960_ADDR, APDS9960_ATIME, 252)
        i2cWriteReg(APDS9960_ADDR, APDS9960_CONTROL, 0x03)
        i2cWriteReg(APDS9960_ADDR, APDS9960_ENABLE, 0x00)
        i2cWriteReg(APDS9960_ADDR, APDS9960_GCONF4, 0x00)
        i2cWriteReg(APDS9960_ADDR, APDS9960_AICLEAR, 0x00)
        i2cWriteReg(APDS9960_ADDR, APDS9960_ENABLE, 0x01)
        i2cWriteReg(APDS9960_ADDR, APDS9960_ENABLE, i2cReadReg(APDS9960_ADDR, APDS9960_ENABLE) | 0x2)
    }

    /**
     * Take a fresh reading from the color sensor and return one channel.
     * Each call measures again, so the value is never out of date.
     * 
     * @param channel which color channel to read
     */
    //% blockId=planetxrgb_value block="RGB %channel value (slow)"
    //% deprecated=true
    //% help=github:planetx-rgb/docs/planetxRGB/channel-value
    //% weight=100
    export function channelValue(channel: RGBChannel): number {
        if (!probed) {
            initSensor()
        }

        let r = 0
        let g = 0
        let b = 0

        if (newSensor) {
            basic.pause(100)
            r = readWord(NEW_ADDR, 0xA0)
            g = readWord(NEW_ADDR, 0xA2)
            b = readWord(NEW_ADDR, 0xA4)

            // Scale each channel to balance the sensor's response
            r *= 1.3 * 0.47 * 0.83
            g *= 0.69 * 0.56 * 0.83
            b *= 0.80 * 0.415 * 0.83

            if (r > b && r > g) {
                b *= 1.18
                g *= 0.95
            }

            r = Math.min(r, 4095.9356)
            g = Math.min(g, 4095.9356)
            b = Math.min(b, 4095.9356)
        } else {
            // Wait until a new measurement is ready
            while (!(i2cReadReg(APDS9960_ADDR, APDS9960_STATUS) & 0x1)) {
                basic.pause(5)
            }
            r = readWord(APDS9960_ADDR, APDS9960_RDATAL)
            g = readWord(APDS9960_ADDR, APDS9960_GDATAL)
            b = readWord(APDS9960_ADDR, APDS9960_BDATAL)
        }

        switch (channel) {
            case RGBChannel.Red:
                return Math.round(r)
            case RGBChannel.Green:
                return Math.round(g)
            case RGBChannel.Blue:
                return Math.round(b)
            default:
                return 0
        }
    }


    /**
     * Get the color sensor ready. Put this in "on start".
     */
    //% blockId=planetxrgb_setup block="set up color sensor"
    //% help=github:planetx-rgb/docs/planetxRGB/setup-sensor
    //% weight=110
    export function setupSensor(): void {
        if (!probed) {
            initSensor()
        }
    }


    /**
     * Quick single-color reading for time-critical loops (no waiting).
     * Reads only the color you pick, so it is quicker than the PlanetX MakeCode blocks.
     * Note: green and blue skip the PlanetX block's red-dominant correction,
     * so don't compare the values obtained with this block
     * with values returned by PlanetX blocks.
     * @param channel which color channel to read
     */
    //% blockId=planetxrgb_fast_color block="RGB %channel value (fast)"
    //% help=github:planetx-rgb/docs/planetxRGB/fast-colour
    //% weight=95
    export function fastColor(channel: RGBChannel): number {
        if (!probed) {
            initSensor()
            basic.pause(100)
        }
        let v = 0
        if (newSensor) {
            let reg = 0
            let scale = 0
            if (channel == RGBChannel.Red){
                reg = 0xA0
                scale = 1.3 * 0.47 * 0.83
            } else if (channel == RGBChannel.Green) {
                reg = 0xA2
                scale = 0.69 * 0.56 * 0.83
            } else if (channel == RGBChannel.Blue) {
                reg = 0xA4
                scale = 0.80 * 0.415 * 0.83
            }
            pins.i2cWriteNumber(NEW_ADDR, reg, NumberFormat.UInt8BE)
            v = pins.i2cReadNumber(NEW_ADDR, NumberFormat.UInt16LE)
            v *= scale
            v = Math.min(v, 4095.9356)
        } else {
            let reg = 0
            if (channel == RGBChannel.Red) {
                reg = APDS9960_RDATAL
            } else if (channel == RGBChannel.Green) {
                reg = APDS9960_GDATAL
            } else if (channel == RGBChannel.Blue) {
                reg = APDS9960_BDATAL
            }
            pins.i2cWriteNumber(APDS9960_ADDR, reg, NumberFormat.UInt8BE)
            v = pins.i2cReadNumber(APDS9960_ADDR, NumberFormat.UInt16LE)
        }
        return Math.round(v)
    }
    
    let whiteLevel = 0
    let silverLevel = 0
    // silver must read at least this much higher than white
    const MIN_DIFFERENCE = 200

    function averageRed(): number {
        let total = 0
        for (let i = 0; i < 5; i++) {
            basic.pause(200)
            total += fastColor(RGBChannel.Red)
        }
        return Math.round(total / 5)
    }

    //% block="calibrate on white"
    //% weight=90
    export function calibrateWhite(): void {
        whiteLevel = averageRed()
        silverLevel = 0
    }

    //% block="calibrate on silver"
    //% weight=89
    export function calibrateSilver(): void {
        silverLevel = averageRed()
    }

    //% block="silver calibration OK?"
    //% weight=88
    export function calibrationOK(): boolean {
        return whiteLevel > 0 && silverLevel - whiteLevel >= MIN_DIFFERENCE
    }

    //% block="silver detected?"
    //% weight=87
    export function silverDetected(): boolean {
        if (!calibrationOK()) {
            return false
        }
        return fastColor(RGBChannel.Red) > (whiteLevel + silverLevel) / 2
    }
}
