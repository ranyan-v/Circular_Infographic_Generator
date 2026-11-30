(function runLayoutOptimizationTests_2026() {
#include "../src/item_layout.jsx"
#include "../src/item_drawing.jsx"
#include "../src/layout_optimization.jsx"

    function assertLayoutOptimization(condition, message) {
        if (!condition) {
            throw new Error("Layout optimization test failed: " + message);
        }
    }

    function getOptimizationArtboardCenterMm(documentRef) {
        var artboard = documentRef.artboards[
            documentRef.artboards.getActiveArtboardIndex()
        ];
        var rect = artboard.artboardRect;
        var topLeft = documentRef.convertCoordinate(
            [rect[0], rect[1]],
            CoordinateSystem.DOCUMENTCOORDINATESYSTEM,
            CoordinateSystem.ARTBOARDCOORDINATESYSTEM
        );
        var bottomRight = documentRef.convertCoordinate(
            [rect[2], rect[3]],
            CoordinateSystem.DOCUMENTCOORDINATESYSTEM,
            CoordinateSystem.ARTBOARDCOORDINATESYSTEM
        );
        var pointsToMm = 25.4 / 72;
        return {
            x: ((topLeft[0] + bottomRight[0]) / 2) * pointsToMm,
            y: ((topLeft[1] + bottomRight[1]) / 2) * pointsToMm
        };
    }

    function createOptimizationLayout(categories, center) {
        return calculateItemLayout(categories, {
            centerXmm: center.x,
            centerYmm: center.y,
            itemRadiusMm: 25,
            itemGapDegrees: 0
        });
    }

    function drawOptimizationItems(layout) {
        return drawItemLayouts(layout, {
            iconDiameterMm: 8,
            iconStrokeWidthMm: 0.5,
            iconStrokeColor: [35, 74, 120],
            iconFillColor: [220, 235, 250],
            textColor: [25, 35, 50],
            fontSizePt: 10,
            textOffsetMm: 2
        });
    }

    function findOptimizationGroup(collection, expectedName) {
        var groupIndex;
        for (groupIndex = 0; groupIndex < collection.length; groupIndex++) {
            if (collection[groupIndex].name === expectedName) {
                return collection[groupIndex];
            }
        }
        return null;
    }

    function findOptimizationItemGroup(rootGroup, categoryIndex,
        categoryName, itemIndex, itemName) {
        var categoryGroup = findOptimizationGroup(rootGroup.groupItems,
            "Category " + String(categoryIndex) + " - " + categoryName);
        if (categoryGroup === null) {
            return null;
        }
        return findOptimizationGroup(categoryGroup.groupItems,
            "Item " + String(itemIndex) + " - " + itemName);
    }

    function labelToIconGap(itemGroup) {
        var iconBounds = itemGroup.pathItems[0].geometricBounds;
        var labelBounds = itemGroup.textFrames[0].geometricBounds;
        return labelBounds[0] - iconBounds[2];
    }

    function commonOptimizationOptions(center) {
        return {
            centerXmm: center.x,
            centerYmm: center.y,
            collisionPaddingMm: 0,
            adjustmentStepMm: 2,
            maxRadialAdjustmentMm: 30,
            maxIterations: 60
        };
    }

    if (app.documents.length === 0) {
        throw new Error("Open an Illustrator document with a visible artboard " +
            "before running this test.");
    }

    var previousCoordinateSystem = app.coordinateSystem;
    var testError;
    var automaticReport_2026;
    var iterationLimitReport_2026;
    var mixedReport_2026;
    var manualReport_2026;
    var separatedReport_2026;
    var automaticLayout_2026;
    var mixedLayout_2026;
    var manualLayout_2026;
    var automaticItemsGroup_2026;
    var mixedItemsGroup_2026;
    var manualItemsGroup_2026;
    var separatedItemsGroup_2026;
    var coordinateSystemBeforeOptimization_2026;
    var coordinateSystemAfterOptimization_2026;
    try {
        app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
        var documentRef_2026 = app.activeDocument;
        var artboardCenter_2026 =
            getOptimizationArtboardCenterMm(documentRef_2026);

        var automaticCenter_2026 = {
            x: artboardCenter_2026.x - 40,
            y: artboardCenter_2026.y
        };
        var automaticCategories_2026 = [
            {
                categoryIndex: 1,
                name: "Auto One",
                startAngle: -2,
                endAngle: 2,
                items: [{ itemIndex: 1, name: "Overlap Label" }]
            },
            {
                categoryIndex: 2,
                name: "Auto Two",
                startAngle: -1,
                endAngle: 3,
                items: [{ itemIndex: 1, name: "Overlap Label" }]
            }
        ];
        automaticLayout_2026 = createOptimizationLayout(
            automaticCategories_2026, automaticCenter_2026);
        automaticItemsGroup_2026 = drawOptimizationItems(
            automaticLayout_2026);
        var automaticBeforeGap_2026 = labelToIconGap(
            findOptimizationItemGroup(automaticItemsGroup_2026,
                2, "Auto Two", 1, "Overlap Label"));
        var automaticOptions_2026 =
            commonOptimizationOptions(automaticCenter_2026);
        automaticOptions_2026.maxRadialAdjustmentMm = 30;
        var noMoveOptions_2026 = commonOptimizationOptions(automaticCenter_2026);
        noMoveOptions_2026.maxIterations = 0;
        iterationLimitReport_2026 = optimizeItemLabelCollisions(
            automaticLayout_2026, automaticItemsGroup_2026,
            noMoveOptions_2026);
        assertLayoutOptimization(iterationLimitReport_2026.adjustments.length === 0,
            "a zero iteration limit must not move any item");
        assertLayoutOptimization(
            iterationLimitReport_2026.unresolvedCollisions.length > 0 &&
                iterationLimitReport_2026.unresolvedCollisions[0].reason ===
                    "iteration-limit",
            "collisions remaining at the iteration limit should be reported");

        coordinateSystemBeforeOptimization_2026 = app.coordinateSystem;
        automaticReport_2026 = optimizeItemLabelCollisions(
            automaticLayout_2026, automaticItemsGroup_2026,
            automaticOptions_2026);
        coordinateSystemAfterOptimization_2026 = app.coordinateSystem;

        assertLayoutOptimization(automaticReport_2026.initialCollisionCount > 0,
            "nearby automatic labels should be detected as overlapping");
        assertLayoutOptimization(automaticReport_2026.adjustments.length > 0,
            "automatic labels should be moved when a useful radial step exists");
        assertLayoutOptimization(automaticReport_2026.success,
            "the automatic overlap example should resolve within its limit");
        assertLayoutOptimization(
            coordinateSystemBeforeOptimization_2026 ===
                coordinateSystemAfterOptimization_2026,
            "optimizer should restore the caller's coordinate system");

        var movedAutomatic_2026 = automaticReport_2026.adjustments[0];
        var movedAutomaticGroup_2026 = findOptimizationItemGroup(
            automaticItemsGroup_2026, movedAutomatic_2026.categoryIndex,
            movedAutomatic_2026.categoryName, movedAutomatic_2026.itemIndex,
            movedAutomatic_2026.itemName);
        assertLayoutOptimization(movedAutomaticGroup_2026 !== null &&
            movedAutomaticGroup_2026.pathItems.length === 1 &&
            movedAutomaticGroup_2026.textFrames.length === 1,
            "item identity and icon/label group structure should be preserved");
        assertLayoutOptimization(Math.abs(labelToIconGap(
            movedAutomaticGroup_2026) - automaticBeforeGap_2026) < 0.1,
            "moving the item group should preserve icon-to-label spacing");
        assertLayoutOptimization(automaticLayout_2026[1].items[0].angle ===
            automaticCategories_2026[1].startAngle + 2,
            "the source layout should not be mutated by optimization");
        assertLayoutOptimization(
            automaticReport_2026.adjustedLayout[0].startAngle ===
                automaticLayout_2026[0].startAngle &&
            automaticReport_2026.adjustedLayout[0].endAngle ===
                automaticLayout_2026[0].endAngle &&
            automaticReport_2026.adjustedLayout[1].startAngle ===
                automaticLayout_2026[1].startAngle &&
            automaticReport_2026.adjustedLayout[1].endAngle ===
                automaticLayout_2026[1].endAngle,
            "optimization must preserve category angle boundaries");
        var automaticAdjustmentIndex;
        for (automaticAdjustmentIndex = 0;
            automaticAdjustmentIndex < automaticReport_2026.adjustments.length;
            automaticAdjustmentIndex++) {
            var automaticAdjustment =
                automaticReport_2026.adjustments[automaticAdjustmentIndex];
            var sourceCategoryIndex =
                (automaticAdjustment.categoryIndex === 1) ? 0 : 1;
            var sourceItem = automaticLayout_2026[sourceCategoryIndex].items[0];
            assertLayoutOptimization(Math.abs(
                automaticAdjustment.toRadialDistanceMm -
                    sourceItem.radialDistanceMm) <=
                    automaticOptions_2026.maxRadialAdjustmentMm + 0.000001,
                "every automatic item's total movement must respect its limit");
            assertLayoutOptimization(automaticAdjustment.angle === sourceItem.angle,
                "each adjustment must preserve its original angle");
        }

        var mixedCenter_2026 = {
            x: artboardCenter_2026.x,
            y: artboardCenter_2026.y
        };
        var mixedCategories_2026 = [
            {
                categoryIndex: 3,
                name: "Manual Fixed",
                startAngle: -5,
                endAngle: 5,
                items: [{
                    itemIndex: 1,
                    name: "Overlap Label",
                    manualAngle: 0
                }]
            },
            {
                categoryIndex: 4,
                name: "Automatic Nearby",
                startAngle: -2,
                endAngle: 4,
                items: [{ itemIndex: 1, name: "Overlap Label" }]
            }
        ];
        mixedLayout_2026 = createOptimizationLayout(mixedCategories_2026,
            mixedCenter_2026);
        mixedItemsGroup_2026 = drawOptimizationItems(mixedLayout_2026);
        var manualBefore_2026 = mixedLayout_2026[0].items[0];
        var manualGroupBefore_2026 = findOptimizationItemGroup(
            mixedItemsGroup_2026, 3, "Manual Fixed", 1, "Overlap Label");
        var manualBoundsBefore_2026 =
            manualGroupBefore_2026.geometricBounds.toString();
        mixedReport_2026 = optimizeItemLabelCollisions(mixedLayout_2026,
            mixedItemsGroup_2026, commonOptimizationOptions(mixedCenter_2026));
        var manualGroupAfter_2026 = findOptimizationItemGroup(
            mixedItemsGroup_2026, 3, "Manual Fixed", 1, "Overlap Label");
        assertLayoutOptimization(mixedReport_2026.initialCollisionCount === 1,
            "the mixed example should begin with exactly one label collision");
        assertLayoutOptimization(mixedReport_2026.success &&
            mixedReport_2026.unresolvedCollisionCount === 0,
            "the automatic label should resolve its collision with the fixed manual label");
        assertLayoutOptimization(manualGroupAfter_2026.geometricBounds.toString() ===
            manualBoundsBefore_2026,
            "an isManual item group must never be moved");
        assertLayoutOptimization(mixedReport_2026.adjustments.length > 0,
            "the automatic item may move to avoid a manual item label");
        assertLayoutOptimization(mixedReport_2026.adjustments[0].categoryIndex !== 3,
            "manual item identity must never appear in the adjustment report");
        assertLayoutOptimization(mixedReport_2026.adjustedLayout[0].items[0].angle ===
            manualBefore_2026.angle &&
            mixedReport_2026.adjustedLayout[0].items[0].radialDistanceMm ===
                manualBefore_2026.radialDistanceMm,
            "manual angle and radial distance must remain unchanged");
        assertLayoutOptimization(mixedReport_2026.adjustedLayout[1].items[0].angle ===
            mixedLayout_2026[1].items[0].angle,
            "automatic item angle must remain unchanged after radial movement");

        var separatedCenter_2026 = {
            x: artboardCenter_2026.x,
            y: artboardCenter_2026.y - 40
        };
        var separatedCategories_2026 = [
            {
                categoryIndex: 7,
                name: "Separated Right",
                startAngle: -5,
                endAngle: 5,
                items: [{ itemIndex: 1, name: "Clear" }]
            },
            {
                categoryIndex: 8,
                name: "Separated Left",
                startAngle: 175,
                endAngle: 185,
                items: [{ itemIndex: 1, name: "Clear" }]
            }
        ];
        var separatedLayout_2026 = createOptimizationLayout(
            separatedCategories_2026, separatedCenter_2026);
        separatedItemsGroup_2026 = drawOptimizationItems(separatedLayout_2026);
        separatedReport_2026 = optimizeItemLabelCollisions(
            separatedLayout_2026, separatedItemsGroup_2026,
            commonOptimizationOptions(separatedCenter_2026));
        assertLayoutOptimization(separatedReport_2026.initialCollisionCount === 0,
            "separated labels should not be reported as colliding");
        assertLayoutOptimization(separatedReport_2026.adjustments.length === 0,
            "non-colliding items should not be moved");

        var manualCenter_2026 = {
            x: artboardCenter_2026.x + 40,
            y: artboardCenter_2026.y
        };
        var manualCategories_2026 = [
            {
                categoryIndex: 5,
                name: "Manual One",
                startAngle: -5,
                endAngle: 5,
                items: [{
                    itemIndex: 1,
                    name: "Fixed Label",
                    manualAngle: 0
                }]
            },
            {
                categoryIndex: 6,
                name: "Manual Two",
                startAngle: -4,
                endAngle: 6,
                items: [{
                    itemIndex: 1,
                    name: "Fixed Label",
                    manualAngle: 1
                }]
            }
        ];
        manualLayout_2026 = createOptimizationLayout(manualCategories_2026,
            manualCenter_2026);
        manualItemsGroup_2026 = drawOptimizationItems(manualLayout_2026);
        var manualOnlyOptions_2026 =
            commonOptimizationOptions(manualCenter_2026);
        manualOnlyOptions_2026.maxIterations = 10;
        manualReport_2026 = optimizeItemLabelCollisions(manualLayout_2026,
            manualItemsGroup_2026, manualOnlyOptions_2026);
        assertLayoutOptimization(manualReport_2026.initialCollisionCount > 0,
            "overlapping manual labels should still be detected");
        assertLayoutOptimization(manualReport_2026.adjustments.length === 0,
            "manual-only collisions must not cause any movement");
        assertLayoutOptimization(manualReport_2026.unresolvedCollisionCount > 0,
            "unmovable manual collisions should be reported unresolved");
        assertLayoutOptimization(
            manualReport_2026.unresolvedCollisions[0].reason ===
                "both-items-manual",
            "manual-only unresolved collisions should identify the reason");
        assertLayoutOptimization(manualReport_2026.adjustedLayout[1].items[0].angle ===
            manualLayout_2026[1].items[0].angle &&
            manualReport_2026.adjustedLayout[1].items[0].radialDistanceMm ===
                manualLayout_2026[1].items[0].radialDistanceMm,
            "manual layout values must be preserved in the returned layout");
    } catch (caughtError) {
        testError = caughtError;
    } finally {
        app.coordinateSystem = previousCoordinateSystem;
    }

    if (testError) {
        throw testError;
    }

    alert("Layout optimization test completed. Automatic label collisions: " +
        automaticReport_2026.initialCollisionCount + "; automatic moves: " +
        automaticReport_2026.adjustments.length + "; remaining: " +
        automaticReport_2026.unresolvedCollisionCount + ". Mixed manual/auto " +
        "moves: " + mixedReport_2026.adjustments.length + ". Manual-only " +
        "unresolved collisions: " + manualReport_2026.unresolvedCollisionCount +
        ". Inspect the four item groups on the artboard and verify the fixed " +
        "manual items did not move.");
})();
