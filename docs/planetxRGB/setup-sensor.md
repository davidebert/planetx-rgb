# set up colour sensor

Gets the PlanetX color sensor ready to use.

```sig
planetxRGB.setupSensor()
```

## What it does

When the sensor is first used, the extension has to find out which version of the sensor is connected and switch it on. This is consistent
with the approach taken by Elecfreaks in the creation of the PlanetX color sensor MakeCode blocks. The initialisation takes up to a second. 
Putting **set up color sensor** in **on start** means that wait happens at the start of your program, and not later while your robot is driving.

## Example

Set up the sensor once at the start, then use it in the **forever** loop.

```blocks
planetxRGB.setupSensor()
basic.forever(function () {
    basic.showNumber(planetxRGB.fastColor(planetxRGB.RGBChannel.Red))
})
```

## Tips

* Use this block **once**, in **on start**.
* If you forget to include this block, the sensor will still set itself up the first time you read it, but your robot may freeze for a moment at that point.

## See also

[RGB value (fast)](./fast-colour)

```package
planetx-rgb=github:davidebert/planetx-rgb
```
