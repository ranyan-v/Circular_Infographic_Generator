/*
 * Circular Infographic Generator
 * Center Circle Drawing
 *
 * Creates an editable native Illustrator circle on the current active layer.
 * Center coordinates are points, diameter and stroke width are millimeters,
 * and color is an RGB triplet with channels from 0 through 255. The caller
 * must select the intended layer and coordinate system before calling.
 */

function drawCenterCircle(centerXPt, centerYPt, diameterMm,
    strokeWidthMm, strokeColorChannels) {
    function requireFiniteCenterCircleNumber(value, description) {
        if (typeof value !== "number" || !isFinite(value)) {
            throw new Error(description + " must be a finite number.");
        }
    }

    requireFiniteCenterCircleNumber(centerXPt, "Center X in points");
    requireFiniteCenterCircleNumber(centerYPt, "Center Y in points");
    requireFiniteCenterCircleNumber(diameterMm, "Circle diameter in mm");
    requireFiniteCenterCircleNumber(strokeWidthMm,
        "Circle stroke width in mm");
    if (diameterMm <= 0 || strokeWidthMm < 0) {
        throw new Error("Circle diameter must be positive and stroke width " +
            "cannot be negative.");
    }
    if (!(strokeColorChannels instanceof Array) ||
        strokeColorChannels.length !== 3) {
        throw new Error("Circle stroke color must be an RGB triplet.");
    }

    var channelIndex;
    for (channelIndex = 0; channelIndex < 3; channelIndex++) {
        requireFiniteCenterCircleNumber(strokeColorChannels[channelIndex],
            "Circle stroke color channel");
        if (strokeColorChannels[channelIndex] < 0 ||
            strokeColorChannels[channelIndex] > 255) {
            throw new Error("Circle stroke color channels must be between " +
                "0 and 255.");
        }
    }

    var pointsPerMm = 72 / 25.4;
    var diameterPt = diameterMm * pointsPerMm;
    var strokeWidthPt = strokeWidthMm * pointsPerMm;
    // ARTBOARD coordinates use decreasing Y values as positions move down.
    var topPt = centerYPt + diameterPt / 2;
    var leftPt = centerXPt - diameterPt / 2;
    var circle = app.activeDocument.activeLayer.pathItems.ellipse(
        topPt,
        leftPt,
        diameterPt,
        diameterPt
    );

    circle.name = "Inner Circle";
    circle.closed = true;
    circle.filled = false;
    circle.stroked = (strokeWidthPt > 0);
    if (strokeWidthPt > 0) {
        var strokeColor = new RGBColor();
        strokeColor.red = strokeColorChannels[0];
        strokeColor.green = strokeColorChannels[1];
        strokeColor.blue = strokeColorChannels[2];
        circle.strokeColor = strokeColor;
        circle.strokeWidth = strokeWidthPt;
    }

    return circle;
}
