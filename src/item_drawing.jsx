/*
 * Circular Infographic Generator
 * Item Drawing Engine
 *
 * Creates editable icon placeholder paths and horizontal point-text labels
 * from calculateItemLayout() output. Layout coordinates are millimeters;
 * Illustrator object coordinates are points. Item positions are interpreted
 * in artboard coordinates: X increases right and downward positions have
 * decreasing Y values. The caller's coordinate-system setting is restored.
 */

function drawItemLayouts(layoutCategories, options) {
    function requireFiniteItemDrawingNumber(value, label) {
        if (typeof value !== "number" || !isFinite(value)) {
            throw new Error(label + " must be a finite number.");
        }
    }

    function copyRgbColor(channels, label) {
        if (!(channels instanceof Array) || channels.length !== 3) {
            throw new Error(label + " must be an RGB array with three channels.");
        }

        var color = new RGBColor();
        var channelIndex;
        for (channelIndex = 0; channelIndex < 3; channelIndex++) {
            requireFiniteItemDrawingNumber(channels[channelIndex], label);
            if (channels[channelIndex] < 0 || channels[channelIndex] > 255) {
                throw new Error(label + " channels must be between 0 and 255.");
            }
        }

        color.red = channels[0];
        color.green = channels[1];
        color.blue = channels[2];
        return color;
    }

    function normalizeItemTextLineBreaks(text) {
        return String(text).replace(/\r\n|\n|\r/g, "\r");
    }

    function itemTextWidthPt(textFrame) {
        var bounds = textFrame.geometricBounds;
        if (!bounds || bounds.length !== 4 ||
            typeof bounds[0] !== "number" ||
            typeof bounds[2] !== "number" ||
            !isFinite(bounds[0]) || !isFinite(bounds[2])) {
            throw new Error("Illustrator could not measure an item label.");
        }
        return Math.abs(bounds[2] - bounds[0]);
    }

    function applyItemTextStyle(textFrame, fontObject, fontSizePt,
        textColor, justification) {
        var attributes = textFrame.textRange.characterAttributes;
        if (fontObject !== null) {
            attributes.textFont = fontObject;
        }
        attributes.size = fontSizePt;
        attributes.fillColor = textColor;
        textFrame.textRange.paragraphAttributes.justification = justification;
    }

    function candidateItemTextFits(textFrame, candidate, fontObject,
        fontSizePt, textColor, justification, maximumWidthPt) {
        textFrame.contents = candidate;
        applyItemTextStyle(textFrame, fontObject, fontSizePt, textColor,
            justification);
        return itemTextWidthPt(textFrame) <= maximumWidthPt + 0.01;
    }

    function itemTextCharacterAt(text, index) {
        var character = text.charAt(index);
        var firstCode = text.charCodeAt(index);
        if (firstCode >= 55296 && firstCode <= 56319 &&
            index + 1 < text.length) {
            var secondCode = text.charCodeAt(index + 1);
            if (secondCode >= 56320 && secondCode <= 57343) {
                character += text.charAt(index + 1);
                return { text: character, length: 2 };
            }
        }
        return { text: character, length: 1 };
    }

    function splitLongItemWord(textFrame, word, fontObject, fontSizePt,
        textColor, justification, maximumWidthPt) {
        var pieces = [];
        var piece = "";
        var index = 0;
        while (index < word.length) {
            var nextCharacter = itemTextCharacterAt(word, index);
            var candidate = piece + nextCharacter.text;
            if (piece.length > 0 && !candidateItemTextFits(textFrame,
                candidate, fontObject, fontSizePt, textColor, justification,
                maximumWidthPt)) {
                pieces.push(piece);
                piece = nextCharacter.text;
            } else {
                piece = candidate;
            }
            index += nextCharacter.length;
        }
        if (piece.length > 0) {
            pieces.push(piece);
        }
        return pieces;
    }

    function wrapItemParagraph(textFrame, paragraph, fontObject, fontSizePt,
        textColor, justification, maximumWidthPt) {
        var trimmedParagraph = paragraph.replace(/^\s+|\s+$/g, "");
        if (trimmedParagraph.length === 0) {
            return [""];
        }

        var words = trimmedParagraph.split(/\s+/);
        var lines = [];
        var line = "";
        var wordIndex;
        for (wordIndex = 0; wordIndex < words.length; wordIndex++) {
            var word = words[wordIndex];
            var candidate = (line.length === 0) ? word : line + " " + word;
            if (candidateItemTextFits(textFrame, candidate, fontObject,
                fontSizePt, textColor, justification, maximumWidthPt)) {
                line = candidate;
            } else {
                if (line.length > 0) {
                    lines.push(line);
                    line = "";
                }

                if (candidateItemTextFits(textFrame, word, fontObject,
                    fontSizePt, textColor, justification, maximumWidthPt)) {
                    line = word;
                } else {
                    var wordPieces = splitLongItemWord(textFrame, word,
                        fontObject, fontSizePt, textColor, justification,
                        maximumWidthPt);
                    var pieceIndex;
                    for (pieceIndex = 0; pieceIndex < wordPieces.length - 1;
                        pieceIndex++) {
                        lines.push(wordPieces[pieceIndex]);
                    }
                    line = wordPieces.length > 0 ?
                        wordPieces[wordPieces.length - 1] : "";
                }
            }
        }
        if (line.length > 0 || lines.length === 0) {
            lines.push(line);
        }
        return lines;
    }

    function wrapItemText(textFrame, text, fontObject, fontSizePt,
        textColor, justification, maximumWidthPt) {
        var paragraphs = normalizeItemTextLineBreaks(text).split("\r");
        var wrappedParagraphs = [];
        var paragraphIndex;
        for (paragraphIndex = 0; paragraphIndex < paragraphs.length;
            paragraphIndex++) {
            wrappedParagraphs.push(wrapItemParagraph(textFrame,
                paragraphs[paragraphIndex], fontObject, fontSizePt,
                textColor, justification, maximumWidthPt).join("\r"));
        }
        return wrappedParagraphs.join("\r");
    }

    function identityText(value) {
        return String(value);
    }

    var settings = options || {};
    var iconDiameterMm = (typeof settings.iconDiameterMm === "undefined") ?
        12 : settings.iconDiameterMm;
    var iconStrokeWidthMm =
        (typeof settings.iconStrokeWidthMm === "undefined") ?
            0.5 : settings.iconStrokeWidthMm;
    var textOffsetMm = (typeof settings.textOffsetMm === "undefined") ?
        3 : settings.textOffsetMm;
    var fontSizePt = (typeof settings.fontSizePt === "undefined") ?
        10 : settings.fontSizePt;
    var fontName = settings.fontName;
    var maxTextWidthMm = (typeof settings.maxTextWidthMm === "undefined") ?
        0 : settings.maxTextWidthMm;
    var iconStrokeChannels =
        (typeof settings.iconStrokeColor === "undefined") ?
            [40, 40, 40] : settings.iconStrokeColor;
    var iconFillChannels = (typeof settings.iconFillColor === "undefined") ?
        [255, 255, 255] : settings.iconFillColor;
    var textChannels = (typeof settings.textColor === "undefined") ?
        [25, 25, 25] : settings.textColor;

    if (!(layoutCategories instanceof Array) || layoutCategories.length === 0) {
        throw new Error("At least one laid-out category is required.");
    }
    requireFiniteItemDrawingNumber(iconDiameterMm, "Icon diameter");
    requireFiniteItemDrawingNumber(iconStrokeWidthMm, "Icon stroke width");
    requireFiniteItemDrawingNumber(textOffsetMm, "Text offset");
    requireFiniteItemDrawingNumber(fontSizePt, "Font size");
    requireFiniteItemDrawingNumber(maxTextWidthMm,
        "Maximum text width in millimeters");
    if (iconDiameterMm <= 0 || iconStrokeWidthMm < 0 ||
        textOffsetMm < 0 || fontSizePt <= 0 || maxTextWidthMm < 0) {
        throw new Error("Icon diameter and font size must be positive; " +
            "stroke width, text offset, and maximum text width cannot be " +
            "negative.");
    }
    if (typeof fontName !== "undefined" &&
        (typeof fontName !== "string" ||
            fontName.replace(/^\s+|\s+$/g, "").length === 0)) {
        throw new Error("Font name must be a non-empty Illustrator font name.");
    }

    // Validate layout records before creating Illustrator artwork.
    var categoryIndex;
    for (categoryIndex = 0; categoryIndex < layoutCategories.length;
        categoryIndex++) {
        var category = layoutCategories[categoryIndex];
        if (!category || typeof category !== "object" ||
            category.categoryIndex === undefined ||
            category.categoryIndex === null || typeof category.name !== "string" ||
            !(category.items instanceof Array) || category.items.length === 0) {
            throw new Error("Invalid category layout at position " +
                categoryIndex + ".");
        }

        var itemIndex;
        for (itemIndex = 0; itemIndex < category.items.length; itemIndex++) {
            var item = category.items[itemIndex];
            if (!item || typeof item !== "object" ||
                item.itemIndex === undefined || item.itemIndex === null ||
                typeof item.name !== "string" ||
                (item.side !== "left" && item.side !== "right")) {
                throw new Error("Invalid item layout at category position " +
                    categoryIndex + ", item position " + itemIndex + ".");
            }
            requireFiniteItemDrawingNumber(item.xMm, "Item X coordinate");
            requireFiniteItemDrawingNumber(item.yMm, "Item Y coordinate");
        }
    }

    var iconStrokeColor = copyRgbColor(iconStrokeChannels,
        "Icon stroke color");
    var iconFillColor = copyRgbColor(iconFillChannels, "Icon fill color");
    var textColor = copyRgbColor(textChannels, "Text color");

    if (app.documents.length === 0) {
        throw new Error("Open an Illustrator document before drawing items.");
    }

    var fontObject = null;
    if (typeof fontName !== "undefined") {
        try {
            fontObject = app.textFonts.getByName(fontName);
        } catch (fontLookupError) {
            throw new Error("Illustrator font not found: " + fontName);
        }
        if (!fontObject || fontObject.name !== fontName) {
            throw new Error("Illustrator font not found: " + fontName);
        }
    }

    var previousCoordinateSystem = app.coordinateSystem;
    var rootGroup;
    try {
        app.coordinateSystem = CoordinateSystem.ARTBOARDCOORDINATESYSTEM;

        var documentRef = app.activeDocument;
        rootGroup = documentRef.activeLayer.groupItems.add();
        rootGroup.name = "Items";

        var mmToPoints = 72 / 25.4;
        var diameterPt = iconDiameterMm * mmToPoints;
        var strokeWidthPt = iconStrokeWidthMm * mmToPoints;
        var textOffsetPt = textOffsetMm * mmToPoints;
        var maximumWidthPt = maxTextWidthMm * mmToPoints;

        for (categoryIndex = 0; categoryIndex < layoutCategories.length;
            categoryIndex++) {
            category = layoutCategories[categoryIndex];
            var categoryGroup = rootGroup.groupItems.add();
            categoryGroup.name = "Category " +
                identityText(category.categoryIndex) + " - " + category.name;

            for (itemIndex = 0; itemIndex < category.items.length; itemIndex++) {
                item = category.items[itemIndex];
                var itemGroup = categoryGroup.groupItems.add();
                itemGroup.name = "Item " + identityText(item.itemIndex) +
                    " - " + item.name;

                // Layout centers are artboard-coordinate millimeters. Convert
                // each center coordinate from mm to points exactly once.
                var centerXPt = item.xMm * mmToPoints;
                var centerYPt = item.yMm * mmToPoints;
                var leftPt = centerXPt - diameterPt / 2;

                // In artboard coordinates Y becomes more negative downward,
                // so the ellipse's top bound is above its center (+ radius).
                var topPt = centerYPt + diameterPt / 2;

                var iconPath = itemGroup.pathItems.ellipse(
                    topPt,
                    leftPt,
                    diameterPt,
                    diameterPt
                );
                iconPath.name = "Icon Placeholder";
                iconPath.filled = true;
                iconPath.fillColor = iconFillColor;
                iconPath.stroked = (strokeWidthPt > 0);
                if (strokeWidthPt > 0) {
                    iconPath.strokeColor = iconStrokeColor;
                    iconPath.strokeWidth = strokeWidthPt;
                }

                var labelFrame = itemGroup.textFrames.add();
                labelFrame.name = "Text Label";
                var labelJustification = (item.side === "right") ?
                    Justification.LEFT : Justification.RIGHT;
                labelFrame.contents = normalizeItemTextLineBreaks(item.name);
                applyItemTextStyle(labelFrame, fontObject, fontSizePt,
                    textColor, labelJustification);
                if (maximumWidthPt > 0) {
                    labelFrame.contents = wrapItemText(labelFrame,
                        labelFrame.contents, fontObject, fontSizePt,
                        textColor, labelJustification, maximumWidthPt);
                    applyItemTextStyle(labelFrame, fontObject, fontSizePt,
                        textColor, labelJustification);
                }

                // position is the text frame's top-left bounding-box point.
                // Positive Y is upward in this artboard coordinate convention.
                var labelWidthPt = labelFrame.width;
                var labelHeightPt = labelFrame.height;
                var labelLeftPt;
                if (item.side === "right") {
                    labelLeftPt = centerXPt + diameterPt / 2 + textOffsetPt;
                } else {
                    labelLeftPt = centerXPt - diameterPt / 2 - textOffsetPt -
                        labelWidthPt;
                }
                var labelTopPt = centerYPt + labelHeightPt / 2;
                labelFrame.position = [labelLeftPt, labelTopPt];
            }
        }

        return rootGroup;
    } finally {
        app.coordinateSystem = previousCoordinateSystem;
    }
}
