(function runItemDrawingTests_2026() {
#include "../src/item_layout.jsx"
#include "../src/item_drawing.jsx"

    function assertItemDrawing(condition, message) {
        if (!condition) {
            throw new Error("Item drawing test failed: " + message);
        }
    }

    function createItemDrawingCenterMm(documentRef, artboardBounds) {
        var artboardTopLeft = documentRef.convertCoordinate(
            [artboardBounds[0], artboardBounds[1]],
            CoordinateSystem.DOCUMENTCOORDINATESYSTEM,
            CoordinateSystem.ARTBOARDCOORDINATESYSTEM
        );
        var artboardBottomRight = documentRef.convertCoordinate(
            [artboardBounds[2], artboardBounds[3]],
            CoordinateSystem.DOCUMENTCOORDINATESYSTEM,
            CoordinateSystem.ARTBOARDCOORDINATESYSTEM
        );
        var left = Math.min(artboardTopLeft[0], artboardBottomRight[0]);
        var right = Math.max(artboardTopLeft[0], artboardBottomRight[0]);
        // Verified artboard coordinates use Y=0 at the top and negative Y
        // values downward, so top is the larger coordinate.
        var top = Math.max(artboardTopLeft[1], artboardBottomRight[1]);
        var bottom = Math.min(artboardTopLeft[1], artboardBottomRight[1]);
        var pointsToMm = 25.4 / 72;
        return {
            x: ((left + right) / 2) * pointsToMm,
            y: ((top + bottom) / 2) * pointsToMm
        };
    }

    function assertItemDrawingNear(actual, expected, message) {
        var tolerancePt = 0.1;
        assertItemDrawing(Math.abs(actual - expected) <= tolerancePt,
            message + "; expected " + expected + " pt, received " + actual +
            " pt");
    }

    function countItemDrawingBreaks(text) {
        var matches = text.match(/\r/g);
        return matches ? matches.length : 0;
    }

    function selectUsableLatinTestFont() {
        var candidateNames = [
            "ArialMT",
            "Arial",
            "Arial-Regular",
            "Helvetica",
            "HelveticaNeue",
            "Calibri",
            "TimesNewRomanPSMT",
            "Verdana"
        ];
        var candidateIndex;
        for (candidateIndex = 0; candidateIndex < candidateNames.length;
            candidateIndex++) {
            try {
                var candidateFont = app.textFonts.getByName(
                    candidateNames[candidateIndex]);
                if (candidateFont && typeof candidateFont.name === "string" &&
                    candidateFont.name.length > 0) {
                    return candidateFont.name;
                }
            } catch (candidateLookupError) {
                // Try the next explicitly approved standard Latin font.
            }
        }

        throw new Error("Item drawing test environment error: none of the " +
            "approved standard Latin fonts (Arial, Helvetica, Calibri, " +
            "Times New Roman, or Verdana) is installed. Install Arial or " +
            "another listed font and rerun the test.");
    }

    function findItemDrawingGroupByName(collection, expectedName) {
        var index;
        for (index = 0; index < collection.length; index++) {
            if (collection[index].name === expectedName) {
                return collection[index];
            }
        }
        return null;
    }

    function checkItemDrawingStructure(root, expectedCategoryCount,
        expectedItemCounts, layout, appearance) {
        assertItemDrawing(root && root.typename === "GroupItem",
            "drawing function should return the Items root group");
        assertItemDrawing(root.groupItems.length === expectedCategoryCount,
            "root should contain one group per category");

        var categoryIndex;
        var itemIndex;
        for (categoryIndex = 0; categoryIndex < expectedCategoryCount;
            categoryIndex++) {
            var layoutCategory = layout[categoryIndex];
            var categoryGroupName = "Category " +
                String(layoutCategory.categoryIndex) + " - " +
                layoutCategory.name;
            var categoryGroup = findItemDrawingGroupByName(root.groupItems,
                categoryGroupName);
            assertItemDrawing(categoryGroup !== null,
                "category identity should be preserved in its group name");
            assertItemDrawing(categoryGroup.typename === "GroupItem",
                "category container should be a GroupItem");
            assertItemDrawing(categoryGroup.groupItems.length ===
                expectedItemCounts[categoryIndex],
                "category should contain the expected item groups");

            for (itemIndex = 0;
                itemIndex < expectedItemCounts[categoryIndex]; itemIndex++) {
                var layoutItem = layoutCategory.items[itemIndex];
                var itemGroupName = "Item " + String(layoutItem.itemIndex) +
                    " - " + layoutItem.name;
                var itemGroup = findItemDrawingGroupByName(
                    categoryGroup.groupItems, itemGroupName);
                assertItemDrawing(itemGroup !== null,
                    "item identity should be preserved in its group name");
                assertItemDrawing(itemGroup.typename === "GroupItem",
                    "each item should have its own GroupItem");
                assertItemDrawing(itemGroup.pathItems.length === 1,
                    "each item group should contain one icon path");
                assertItemDrawing(itemGroup.textFrames.length === 1,
                    "each item group should contain one text frame");
                assertItemDrawing(itemGroup.pathItems[0].typename === "PathItem",
                    "icon placeholder should be a native PathItem");
                assertItemDrawing(itemGroup.textFrames[0].typename ===
                    "TextFrame",
                    "text label should be an editable Illustrator text frame");

                var iconPath = itemGroup.pathItems[0];
                var labelFrame = itemGroup.textFrames[0];
                var pointsPerMm = 72 / 25.4;
                var iconDiameterPt = appearance.iconDiameterMm * pointsPerMm;
                var iconCenterXPt = layoutItem.xMm * pointsPerMm;
                var iconCenterYPt = layoutItem.yMm * pointsPerMm;
                var iconBounds = iconPath.geometricBounds;

                assertItemDrawing(labelFrame.contents === layoutItem.name,
                    "text content should preserve item identity");
                assertItemDrawingNear(iconBounds[0],
                    iconCenterXPt - iconDiameterPt / 2,
                    "icon left should match calculated item X");
                assertItemDrawingNear(iconBounds[1],
                    iconCenterYPt + iconDiameterPt / 2,
                    "icon top should match calculated item Y");
                assertItemDrawingNear(iconBounds[2],
                    iconCenterXPt + iconDiameterPt / 2,
                    "icon right should match calculated item X");
                assertItemDrawingNear(iconBounds[3],
                    iconCenterYPt - iconDiameterPt / 2,
                    "icon bottom should match calculated item Y");

                var labelPosition = labelFrame.position;
                var labelWidthPt = labelFrame.width;
                var labelHeightPt = labelFrame.height;
                var textOffsetPt = appearance.textOffsetMm * pointsPerMm;
                var expectedLabelLeft;
                if (layoutItem.side === "right") {
                    expectedLabelLeft = iconCenterXPt + iconDiameterPt / 2 +
                        textOffsetPt;
                } else {
                    expectedLabelLeft = iconCenterXPt - iconDiameterPt / 2 -
                        textOffsetPt - labelWidthPt;
                }
                var expectedLabelTop = iconCenterYPt + labelHeightPt / 2;
                assertItemDrawingNear(labelPosition[0], expectedLabelLeft,
                    "label should have the expected left/right offset");
                assertItemDrawingNear(labelPosition[1], expectedLabelTop,
                    "label vertical center should match its icon center");
                assertItemDrawingNear(
                    labelFrame.textRange.characterAttributes.size,
                    appearance.fontSizePt,
                    "label should keep the configured font size");
                assertItemDrawing(typeof labelFrame.textRange.characterAttributes
                    .textFont.name === "string" &&
                    labelFrame.textRange.characterAttributes.textFont.name.length > 0,
                    "label should retain Illustrator's default or configured font");
                if (appearance.fontName) {
                    assertItemDrawing(
                        labelFrame.textRange.characterAttributes.textFont.name ===
                            appearance.fontName,
                        "label should use the requested installed font face");
                }
                var expectedJustification = (layoutItem.side === "right") ?
                    Justification.LEFT : Justification.RIGHT;
                assertItemDrawing(
                    labelFrame.textRange.paragraphAttributes.justification ===
                        expectedJustification,
                    "label justification should match its left/right side");
            }
        }
    }

    if (app.documents.length === 0) {
        throw new Error("Open a document with a visible artboard before " +
            "running the item drawing test.");
    }

    var previousCoordinateSystem = app.coordinateSystem;
    var rootGroup_2026;
    var testError;
    try {
        app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
        var activeDocument_2026 = app.activeDocument;
        var artboardBounds_2026 = activeDocument_2026.artboards[
            activeDocument_2026.artboards.getActiveArtboardIndex()
        ].artboardRect;
        var center_2026 = createItemDrawingCenterMm(activeDocument_2026,
            artboardBounds_2026);

        app.coordinateSystem = CoordinateSystem.ARTBOARDCOORDINATESYSTEM;

        var sourceCategories_2026 = [
            {
                categoryIndex: 1,
                name: "Right Side",
                startAngle: 300,
                endAngle: 420,
                items: [
                    { itemIndex: 1, name: "North East", manualAngle: 325 },
                    { itemIndex: 2, name: "East", manualAngle: 0 },
                    { itemIndex: 3, name: "South East", manualAngle: 35 }
                ]
            },
            {
                categoryIndex: 2,
                name: "Left Side",
                startAngle: 120,
                endAngle: 240,
                items: [
                    { itemIndex: 1, name: "North West", manualAngle: 215 },
                    { itemIndex: 2, name: "West", manualAngle: 180 },
                    { itemIndex: 3, name: "South West", manualAngle: 145 }
                ]
            }
        ];
        var layout_2026 = calculateItemLayout(sourceCategories_2026, {
            centerXmm: center_2026.x,
            centerYmm: center_2026.y,
            itemRadiusMm: 48,
            itemGapDegrees: 4
        });

        var appearance_2026 = {
            iconDiameterMm: 11,
            iconStrokeWidthMm: 0.6,
            iconStrokeColor: [35, 74, 120],
            iconFillColor: [214, 232, 250],
            textColor: [30, 45, 65],
            fontSizePt: 12,
            textOffsetMm: 3
        };
        // Layout coordinates are artboard-based. Call the renderer while the
        // app is in document mode to verify it restores the caller's setting.
        app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
        var coordinateSystemBeforeDraw_2026 = app.coordinateSystem;
        rootGroup_2026 = drawItemLayouts(layout_2026, appearance_2026);
        assertItemDrawing(app.coordinateSystem === coordinateSystemBeforeDraw_2026,
            "drawing function should restore the caller's coordinate system");

        app.coordinateSystem = CoordinateSystem.ARTBOARDCOORDINATESYSTEM;
        checkItemDrawingStructure(rootGroup_2026, 2, [3, 3], layout_2026,
            appearance_2026);

        var wrappingFontName_2026 = selectUsableLatinTestFont();
        var wrappingSource_2026 = [{
            categoryIndex: 3,
            name: "Wrapping",
            startAngle: 0,
            endAngle: 180,
            items: [
                {
                    itemIndex: 1,
                    name: "Several short words should wrap within this label.",
                    manualAngle: 30
                },
                {
                    itemIndex: 2,
                    name: "First part stays here\nSecond part has many short words to wrap on its own.",
                    manualAngle: 150
                },
                {
                    itemIndex: 3,
                    name: "Antidisestablishmentarianism",
                    manualAngle: 60
                }
            ]
        }];
        var wrappingLayout_2026 = calculateItemLayout(wrappingSource_2026, {
            centerXmm: center_2026.x,
            centerYmm: center_2026.y,
            itemRadiusMm: 60,
            itemGapDegrees: 0
        });
        var wrappingAppearance_2026 = {
            iconDiameterMm: 11,
            iconStrokeWidthMm: 0.6,
            iconStrokeColor: [35, 74, 120],
            iconFillColor: [214, 232, 250],
            textColor: [30, 45, 65],
            fontName: wrappingFontName_2026,
            fontSizePt: 12,
            textOffsetMm: 3,
            maxTextWidthMm: 22
        };
        var wrappingGroup_2026 = drawItemLayouts(wrappingLayout_2026,
            wrappingAppearance_2026);
        var wrappingCategoryGroup_2026 = findItemDrawingGroupByName(
            wrappingGroup_2026.groupItems, "Category 3 - Wrapping");
        assertItemDrawing(wrappingCategoryGroup_2026 !== null,
            "wrapping test category should be present");
        var wrappingMaximumWidthPt_2026 =
            wrappingAppearance_2026.maxTextWidthMm * 72 / 25.4;
        var wrappingItemIndex_2026;
        for (wrappingItemIndex_2026 = 0; wrappingItemIndex_2026 < 3;
            wrappingItemIndex_2026++) {
            var wrappingLayoutItem_2026 =
                wrappingLayout_2026[0].items[wrappingItemIndex_2026];
            var wrappingItemGroup_2026 = findItemDrawingGroupByName(
                wrappingCategoryGroup_2026.groupItems,
                "Item " + String(wrappingItemIndex_2026 + 1) + " - " +
                    wrappingLayoutItem_2026.name);
            var wrappingFrame_2026 = wrappingItemGroup_2026.textFrames[0];
            var wrappingBounds_2026 = wrappingFrame_2026.geometricBounds;
            var wrappingWidthPt_2026 = Math.abs(
                wrappingBounds_2026[2] - wrappingBounds_2026[0]);
            assertItemDrawing(wrappingFrame_2026.typename === "TextFrame" &&
                wrappingFrame_2026.kind === TextType.POINTTEXT,
                "wrapped labels should remain editable Point Text");
            assertItemDrawing(wrappingFrame_2026.textRange.characterAttributes
                .textFont.name === wrappingFontName_2026,
                "custom font face should be applied before text measurement");
            assertItemDrawing(wrappingFrame_2026.textRange.characterAttributes
                .size === wrappingAppearance_2026.fontSizePt,
                "configured wrapped-label font size should be applied");
            assertItemDrawing(wrappingWidthPt_2026 <=
                wrappingMaximumWidthPt_2026 + 0.5,
                "rendered label bounds should fit the configured maximum width");

            var wrappingIconBounds_2026 =
                wrappingItemGroup_2026.pathItems[0].geometricBounds;
            var wrappingPosition_2026 = wrappingFrame_2026.position;
            var wrappedLabelWidth_2026 = wrappingFrame_2026.width;
            var wrappedLabelHeight_2026 = wrappingFrame_2026.height;
            var expectedWrappedLeft_2026;
            if (wrappingLayoutItem_2026.side === "right") {
                expectedWrappedLeft_2026 = wrappingIconBounds_2026[2] +
                    wrappingAppearance_2026.textOffsetMm * 72 / 25.4;
            } else {
                expectedWrappedLeft_2026 = wrappingIconBounds_2026[0] -
                    wrappingAppearance_2026.textOffsetMm * 72 / 25.4 -
                    wrappedLabelWidth_2026;
            }
            assertItemDrawingNear(wrappingPosition_2026[0],
                expectedWrappedLeft_2026,
                "wrapped label should preserve its side-based horizontal gap");
            assertItemDrawingNear(wrappingPosition_2026[1],
                ((wrappingIconBounds_2026[1] + wrappingIconBounds_2026[3]) / 2) +
                    wrappedLabelHeight_2026 / 2,
                "wrapped label should remain vertically centered on its icon");
        }
        var automaticWrapItemGroup_2026 = findItemDrawingGroupByName(
            wrappingCategoryGroup_2026.groupItems,
            "Item 1 - Several short words should wrap within this label.");
        var manualWrapItemGroup_2026 = findItemDrawingGroupByName(
            wrappingCategoryGroup_2026.groupItems,
            "Item 2 - First part stays here\nSecond part has many short words to wrap on its own.");
        var longWordItemGroup_2026 = findItemDrawingGroupByName(
            wrappingCategoryGroup_2026.groupItems,
            "Item 3 - Antidisestablishmentarianism");
        assertItemDrawing(automaticWrapItemGroup_2026 !== null &&
            manualWrapItemGroup_2026 !== null &&
            longWordItemGroup_2026 !== null,
            "all wrapping test item groups should preserve their identities");
        var automaticallyWrappedText_2026 =
            automaticWrapItemGroup_2026.textFrames[0].contents;
        assertItemDrawing(countItemDrawingBreaks(
            automaticallyWrappedText_2026) > 0,
            "long prose should wrap automatically at word boundaries");
        assertItemDrawing(automaticallyWrappedText_2026.replace(/\r/g, " ")
            .replace(/\s+/g, " ") === wrappingLayout_2026[0].items[0].name,
            "automatic wrapping should keep complete words and their order");
        var manuallyWrappedText_2026 =
            manualWrapItemGroup_2026.textFrames[0].contents;
        assertItemDrawing(manuallyWrappedText_2026.indexOf(
            "here\rSecond") >= 0 &&
            countItemDrawingBreaks(manuallyWrappedText_2026) >= 2,
            "manual paragraph breaks should be preserved while paragraphs wrap independently");
        var longWordFrame_2026 =
            longWordItemGroup_2026.textFrames[0];
        assertItemDrawing(countItemDrawingBreaks(longWordFrame_2026.contents) > 0 &&
            longWordFrame_2026.contents.replace(/\r/g, "") ===
                wrappingLayout_2026[0].items[2].name,
            "a word wider than the limit should use character-level fallback breaks");

        var unlimitedSource_2026 = [{
            categoryIndex: 4,
            name: "Unlimited",
            startAngle: 0,
            endAngle: 180,
            items: [{
                itemIndex: 1,
                name: "This long label remains on one line when width is unlimited",
                manualAngle: 30
            }]
        }];
        var unlimitedLayout_2026 = calculateItemLayout(unlimitedSource_2026, {
            centerXmm: center_2026.x,
            centerYmm: center_2026.y,
            itemRadiusMm: 60,
            itemGapDegrees: 0
        });
        var unlimitedAppearance_2026 = {
            iconDiameterMm: 11,
            iconStrokeWidthMm: 0.6,
            iconStrokeColor: [35, 74, 120],
            iconFillColor: [214, 232, 250],
            textColor: [30, 45, 65],
            fontSizePt: 12,
            textOffsetMm: 3,
            maxTextWidthMm: 0
        };
        var unlimitedGroup_2026 = drawItemLayouts(unlimitedLayout_2026,
            unlimitedAppearance_2026);
        assertItemDrawing(unlimitedGroup_2026.groupItems[0].groupItems[0]
            .textFrames[0].contents === unlimitedLayout_2026[0].items[0].name,
            "zero maximum width should leave the label unwrapped");

        var pageItemsBeforeInvalidTextSettings_2026 =
            activeDocument_2026.pageItems.length;
        var invalidTextAppearance_2026 = {
            iconDiameterMm: 11,
            iconStrokeWidthMm: 0.6,
            iconStrokeColor: [35, 74, 120],
            iconFillColor: [214, 232, 250],
            textColor: [30, 45, 65],
            fontSizePt: 12,
            textOffsetMm: 3,
            maxTextWidthMm: -1
        };
        var invalidWidthRejected_2026 = false;
        try {
            drawItemLayouts(unlimitedLayout_2026, invalidTextAppearance_2026);
        } catch (invalidWidthError_2026) {
            invalidWidthRejected_2026 = true;
        }
        assertItemDrawing(invalidWidthRejected_2026 &&
            activeDocument_2026.pageItems.length ===
                pageItemsBeforeInvalidTextSettings_2026,
            "negative maximum width should fail before creating artwork");
        invalidTextAppearance_2026.maxTextWidthMm = 0;
        invalidTextAppearance_2026.fontSizePt = 0;
        var invalidFontSizeRejected_2026 = false;
        try {
            drawItemLayouts(unlimitedLayout_2026, invalidTextAppearance_2026);
        } catch (invalidFontSizeError_2026) {
            invalidFontSizeRejected_2026 = true;
        }
        assertItemDrawing(invalidFontSizeRejected_2026 &&
            activeDocument_2026.pageItems.length ===
                pageItemsBeforeInvalidTextSettings_2026,
            "nonpositive font size should fail before creating artwork");
    } catch (caughtError) {
        testError = caughtError;
    } finally {
        app.coordinateSystem = previousCoordinateSystem;
    }

    if (testError) {
        throw testError;
    }

    alert("Item drawing and text formatting tests completed. Checked default " +
        "and custom fonts, font size, unlimited width, measured wrapping, " +
        "manual paragraphs, long-word fallback, text bounds, editability, " +
        "left/right positioning, and invalid settings. Inspect the active " +
        "artboard for wrapped label placement.");
})();
